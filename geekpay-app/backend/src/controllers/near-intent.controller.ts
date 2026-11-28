import { type NextFunction, type Request, type Response } from 'express';
import { In } from 'typeorm';
import {
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
  WithdrawalSignatureType,
} from '../entities/model.entity';
import type Invoice from '../entities/invoice.entity';
import type NearIntent from '../entities/near-intent.entity';
import { ACTIVE_TREASURY_PAYOUT_INDEX } from '../entities/near-intent.entity';
import {
  findInvoice,
  findInvoices,
  getInvoiceSearchParams,
} from '../services/invoices.service';
import {
  applyIntentStatusEffects,
  createPaymentIntent,
  createUserSwapIntent,
  createWithdrawalNearIntent,
  fetchSupportedTokens,
  findActivePaymentIntent,
  findActiveTreasuryPayout,
  findSettledTreasuryPayout,
  findUserIntent,
  requestPaymentQuote,
  requestUserSwapQuote,
  requestTreasuryPayoutQuote,
  submitDepositTx,
  submitTreasuryDeposit,
  syncIntentStatus,
} from '../services/near-intents.service';
import {
  findWithdrawalWallets,
  verifyWithdrawalAuthorization,
} from '../services/withdrawal-auth.service';
// Same wording as invoice.controller's module-local constant, so a caller cannot tell "does
// not exist" apart from "not yours" here either.
const INVOICE_ERROR_404_OR_403 = 'Payment request not found or action is not allowed';

// One API set for every NEAR Intents purpose. The 1Click API is proxied here rather than
// called from the browser so the JWT stays out of the client bundle, and so an invoice can
// only be marked paid off a settlement status this server fetched itself - never off a
// frontend callback, which is how the escrow flow loses track of invoices when a tab closes
// mid-payment.

export const getIntentsTokensHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const tokens = await fetchSupportedTokens();

    return res.status(200).json({ tokens });
  } catch (error) {
    return next(error);
  }
};

// The two treasury-payout flows share almost everything: a withdrawal is the contractor pulling
// a paid invoice out, a refund is the customer cancelling it and getting paid back. They differ
// only in who may call and the wording - the reservation, signature check, in-flight/settled
// guards, and treasury deposit are identical, so both run through runTreasuryPayoutQuote.
type TreasuryPayoutFlow = {
  purpose: NearIntentPurposeEnumType.WITHDRAWAL | NearIntentPurposeEnumType.REFUND;
  // Who owns the payout: the receiver withdraws, the sender refunds.
  caller: 'receiver' | 'sender';
  notPaidMessage: string;
  // The noun the authorization messages use ('withdrawal' / 'cancellation').
  action: string;
};

// A Postgres unique-violation (23505) on the active-payout partial index: two payout requests
// for the same invoice raced past the app-level guard and both tried to insert.
const isActivePayoutConflict = (error: unknown): boolean => {
  const pg = error as { driverError?: { code?: string; constraint?: string }; code?: string; constraint?: string };
  const code = pg?.driverError?.code ?? pg?.code;
  const constraint = pg?.driverError?.constraint ?? pg?.constraint;

  return code === '23505' && constraint === ACTIVE_TREASURY_PAYOUT_INDEX;
};

const runTreasuryPayoutQuote = async (
  req: Request,
  res: Response,
  flow: TreasuryPayoutFlow,
): Promise<Response> => {
  const { user } = res.locals;
  const {
    id, destinationAsset, recipient, dry, slippageTolerance, confidentiality, deadline,
    signature, signatureType, publicKey, nonce,
  } = req.body;

  // Scope the invoice to the calling party - the receiver may withdraw, the sender may refund -
  // and only a paid intents invoice has treasury funds to pay out.
  const ownerWhere = flow.caller === 'receiver'
    ? { receiver: { id: user.id } }
    : { sender: { id: user.id } };
  const invoice = await findInvoice({ where: { id, ...ownerWhere } });
  if (!invoice) {
    return res.status(404).json({ message: INVOICE_ERROR_404_OR_403 });
  }

  if (invoice.payment_method !== InvoicePaymentMethodEnumType.NEAR_INTENTS) {
    return res.status(400).json({ message: 'This payment request is not paid through NEAR Intents' });
  }

  if (invoice.status !== InvoiceStatus.PAID) {
    return res.status(400).json({ message: flow.notPaidMessage });
  }

  // A dry quote is a preview - no reservation, no funds move, so it needs no signature.
  if (dry) {
    const preview = await requestTreasuryPayoutQuote({
      invoice, destinationAsset, recipient, dry: true, slippageTolerance, confidentiality,
    });

    return res.status(200).json({ quote: preview.quote });
  }

  // Everything below reserves a 1Click deposit address and moves treasury funds, so authorize
  // BEFORE reserving - a rejected request must not leak a committed quote. The backend moves
  // treasury funds off the caller's say-so, so a session alone must never redirect a payout: it
  // is authorized by a signature from one of the caller's registered wallets, binding this
  // invoice, destination and recipient. signatureType names the scheme explicitly (EVM EIP-712 /
  // NEAR NEP-413 / TRON TronLink); a caller with no signable wallet connects one to sign, no gas.
  const wallets = await findWithdrawalWallets(user.id);
  const authorized = signature && await verifyWithdrawalAuthorization({
    userId: user.id,
    invoice,
    destinationAsset,
    recipient,
    deadline,
    signatureType: signatureType ?? WithdrawalSignatureType.EVM,
    signature,
    publicKey,
    nonce,
  });
  if (!authorized) {
    return res.status(403).json({
      message: wallets.length
        ? `The ${flow.action} is not signed by a wallet registered on this account`
        : `Connect a wallet to authorize the ${flow.action}`,
    });
  }

  // Friendly gates; the uq_near_intents_open_treasury_payout index is the race-proof backstop.
  // Withdrawal and refund are mutually exclusive, so an in-flight or already-settled payout of
  // either kind blocks this one - no invoice is both withdrawn and refunded, nor paid out twice.
  const active = await findActiveTreasuryPayout(invoice.id);
  if (active) {
    return res.status(409).json({
      message: 'A withdrawal or refund for this payment request is already in progress',
    });
  }

  const settled = await findSettledTreasuryPayout(invoice.id);
  if (settled) {
    return res.status(409).json({
      message: 'This payment request has already been withdrawn or refunded',
    });
  }

  const response = await requestTreasuryPayoutQuote({
    invoice, destinationAsset, recipient, dry: false, slippageTolerance, confidentiality,
  });

  let intent: NearIntent;
  try {
    intent = await createWithdrawalNearIntent(response, invoice, user, flow.purpose, signature);
  } catch (error) {
    // Two requests raced past the in-flight guard together: the partial-unique index rejects
    // the second insert. Same meaning as the 409 above - a payout is already in progress - so
    // surface it as that, not a 500.
    if (isActivePayoutConflict(error)) {
      return res.status(409).json({
        message: 'A withdrawal or refund for this payment request is already in progress',
      });
    }

    throw error;
  }

  // The treasury is the depositor: without this transfer the intent sits at PENDING_DEPOSIT until
  // its deadline. On a transfer error the intent is LEFT pending on purpose - the RPC can error
  // after broadcasting, so marking it FAILED here would free the single-payout gate and risk a
  // double payout. The signed bytes are persisted on the row before broadcasting, so the
  // every-minute sweep re-broadcasts those exact bytes (at-most-once by nonce) and reconciles
  // the true outcome from 1Click; the gate holds until then.
  await submitTreasuryDeposit(intent);

  return res.status(200).json({ quote: response.quote, intent });
};

// A contractor withdrawing a paid invoice out of the treasury.
const handleWithdrawalQuote = (req: Request, res: Response): Promise<Response> =>
  runTreasuryPayoutQuote(req, res, {
    purpose: NearIntentPurposeEnumType.WITHDRAWAL,
    caller: 'receiver',
    notPaidMessage: 'Only a paid payment request can be withdrawn',
    action: 'withdrawal',
  });

// A customer cancelling a paid invoice and being refunded from the treasury.
const handleRefundQuote = (req: Request, res: Response): Promise<Response> =>
  runTreasuryPayoutQuote(req, res, {
    purpose: NearIntentPurposeEnumType.REFUND,
    caller: 'sender',
    notPaidMessage: 'Only a paid payment request can be cancelled',
    action: 'cancellation',
  });

// A user-initiated swap: EXACT_INPUT to the user's own recipient, no invoice and no treasury.
const handleUserSwapQuote = async (req: Request, res: Response): Promise<Response> => {
  const { user } = res.locals;
  const {
    originAsset, destinationAsset, amount, refundTo, recipient, dry, slippageTolerance,
    confidentiality,
  } = req.body;

  const response = await requestUserSwapQuote({
    dry: Boolean(dry), originAsset, destinationAsset, amount, refundTo, recipient,
    slippageTolerance, confidentiality,
  });

  if (dry) {
    return res.status(200).json({ quote: response.quote });
  }

  const intent = await createUserSwapIntent(response, user);

  return res.status(200).json({ quote: response.quote, intent });
};

// A customer paying one or more invoices with a single deposit: EXACT_OUTPUT of the summed
// totals into the treasury. Every id must resolve to an invoice the caller may pay,
// intents-based and awaiting payment - one bad id fails the whole batch loudly instead of
// silently paying a subset.
const handlePaymentQuote = async (req: Request, res: Response): Promise<Response> => {
  const { user } = res.locals;
  const {
    ids, originAsset, refundTo, dry, slippageTolerance, confidentiality,
  } = req.body;

  const uniqueIds = [...new Set(ids as string[])];
  const invoices: Invoice[] = await findInvoices({
    where: { id: In(uniqueIds), ...getInvoiceSearchParams(user) },
  });
  if (invoices.length !== uniqueIds.length) {
    return res.status(404).json({ message: INVOICE_ERROR_404_OR_403 });
  }

  if (invoices.some(invoice => invoice.payment_method !== InvoicePaymentMethodEnumType.NEAR_INTENTS)) {
    return res.status(400).json({ message: 'This payment request is not paid through NEAR Intents' });
  }

  if (invoices.some(invoice => invoice.status !== InvoiceStatus.READY_TO_PAY)) {
    return res.status(400).json({ message: 'Payment request is not ready to be paid' });
  }

  // A dry quote is a preview and reserves nothing, so only a commit is gated: one payment
  // attempt in flight (or settled but not yet flipped) per invoice - the same
  // defense-in-depth the treasury payouts carry.
  if (!dry && await findActivePaymentIntent(uniqueIds)) {
    return res.status(409).json({
      message: 'A payment for one of these payment requests is already in progress',
    });
  }

  const response = await requestPaymentQuote({
    invoices, originAsset, refundTo, dry: Boolean(dry), slippageTolerance, confidentiality,
  });

  // A dry quote prices the route without reserving a deposit address - it is the preview the
  // payer sees while choosing an asset. Only a committed quote creates something to track.
  if (dry) {
    return res.status(200).json({ quote: response.quote });
  }

  const intent = await createPaymentIntent(response, invoices, user);

  return res.status(200).json({ quote: response.quote, intent });
};

// One quote endpoint for every purpose, dispatched on the body's explicit `type` to the handler
// for that flow. The saved intent records the type as its purpose.
export const requestIntentsQuoteHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    switch (req.body.type) {
      case NearIntentPurposeEnumType.WITHDRAWAL:
        return await handleWithdrawalQuote(req, res);
      case NearIntentPurposeEnumType.REFUND:
        return await handleRefundQuote(req, res);
      case NearIntentPurposeEnumType.USER_SWAP:
        return await handleUserSwapQuote(req, res);
      default:
        return await handlePaymentQuote(req, res);
    }
  } catch (error) {
    return next(error);
  }
};

// Optional accelerator per the 1Click docs: forwarding the deposit tx hash lets 1Click pick
// the transfer up ahead of its own chain scanning. Settlement works without this call, so the
// frontend fires it best-effort after a wallet transfer.
export const submitIntentsDepositHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { depositAddress, txHash } = req.body;

    const intent = await findUserIntent(user.id, depositAddress);
    if (!intent) {
      return res.status(404).json({
        message: 'No intent found for this deposit address',
      });
    }

    await submitDepositTx(intent.deposit_address, txHash);

    return res.status(200).json({ status: 'success' });
  } catch (error) {
    return next(error);
  }
};

// One status endpoint for every purpose: the intent is looked up by deposit address, scoped
// to the user who requested the quote. What SUCCESS means depends on the intent's purpose -
// a PAYMENT settles its invoice, a USER_SWAP has nothing further to do.
export const getIntentsStatusHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { depositAddress } = req.body;

    const intent = await findUserIntent(user.id, depositAddress);
    if (!intent) {
      return res.status(404).json({
        message: 'No intent found for this deposit address',
      });
    }

    const synced = await syncIntentStatus(intent);
    await applyIntentStatusEffects(synced);

    // One entry per invoice this intent touches, keyed by invoice id: a payment's links
    // (each with its snapshotted share of the deposit), a payout's single invoice. The
    // tracking screens read the same shape for every purpose; null for a user swap.
    const withdrawalInvoices = intent.withdrawalInvoice
      ? [{ invoice: intent.withdrawalInvoice, amount: String(intent.withdrawalInvoice.total_amount) }]
      : [];
    const linkedInvoices = intent.paymentInvoices?.length
      ? intent.paymentInvoices.map(link => ({ invoice: link.invoice, amount: link.amount }))
      : withdrawalInvoices;

    return res.status(200).json({
      // The loaded relations stay out of the payload - `invoices` carries the one thing the
      // caller needs from them.
      intent: { ...synced, withdrawalInvoice: undefined, user: undefined, paymentInvoices: undefined },
      invoices: linkedInvoices.length
        ? Object.fromEntries(linkedInvoices.map(({ invoice, amount }) =>
          [invoice.id, { status: invoice.status, amount }]))
        : null,
    });
  } catch (error) {
    return next(error);
  }
};
