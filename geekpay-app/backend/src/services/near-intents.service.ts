import config from 'config';
import { parseUnits } from 'ethers';
import { type FindOptionsWhere, In, IsNull, MoreThan, Not } from 'typeorm';
import {
  InvoiceChangelogType,
  InvoiceStatus,
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
} from '../entities/model.entity';
import { AppDataSource } from '../utils/data-source';
import NearIntent from '../entities/near-intent.entity';
import NearIntentPaymentInvoice from '../entities/near-intent-payment-invoice.entity';
import Invoice from '../entities/invoice.entity';
import {
  broadcastSignedTx, decodeSignedTxNonce, ftStorageDeposit, getViewFunctionResult, isTxSuccess, signFtTransfer,
} from '../utils/protocols/near';
import { mapInChunks } from '../utils/helpers';
import AppError from '../utils/appError';
import { createInvoiceChangelog } from './invoices.service';
import type User from '../entities/user.entity';

// Client for the NEAR Intents 1Click API, per docs.near-intents.org (integration/
// distribution-channels/1click-api). The JWT matters beyond secrecy: unauthenticated quote
// requests pay a 0.2% platform fee, authenticated ones pay none - so a deploy without
// NEAR_INTENTS_JWT silently costs 20bps on every payment. It lives server-side so the client
// bundle stops shipping it.

const apiUrl = () => config.get<string>('nearIntentsApiUrl');

const authHeaders = (): Record<string, string> => {
  const jwt = config.get<string>('nearIntentsJwt');
  if (!jwt) {
    // Unauthenticated 1Click requests are served, but with a 0.2% platform fee - a
    // misconfigured deploy would silently make every payment more expensive.
    throw new Error('NEAR_INTENTS_JWT is not configured');
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${jwt}`,
  };
};

// GET /v0/tokens response entry, per the API reference.
export type OneClickToken = {
  assetId: string;
  decimals: number;
  blockchain: string;
  symbol: string;
  price: number;
  priceUpdatedAt: string;
  contractAddress?: string;
};

// GET /v0/tokens is ~186 assets and changes rarely; one upstream call every five minutes is
// plenty for every concurrent payer.
const TOKENS_CACHE_MS = 5 * 60_000;
let tokensCache: { at: number; tokens: OneClickToken[] } | null = null;

export const fetchSupportedTokens = async (): Promise<OneClickToken[]> => {
  if (tokensCache && Date.now() - tokensCache.at < TOKENS_CACHE_MS) {
    return tokensCache.tokens;
  }

  const res = await fetch(`${apiUrl()}/tokens`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error(`1Click /tokens responded ${res.status}`);
  }

  const tokens = await res.json() as OneClickToken[];
  tokensCache = { at: Date.now(), tokens };

  return tokens;
};

// Decimals differ per asset and 1Click's token list is the authority on them - never
// hardcode a decimals count next to a configurable asset id.
const getAssetDecimals = async (assetId: string): Promise<number> => {
  const token = (await fetchSupportedTokens()).find(t => t.assetId === assetId);
  if (!token) {
    throw new Error(`Asset ${assetId} is not in the 1Click supported-token list`);
  }

  return token.decimals;
};

// The treasury always receives the exact invoiced amount: swapType EXACT_OUTPUT puts the
// spread and the slippage buffer on the payer's side of the quote, which is the only mode
// where "the invoice says $500" stays true after settlement. EXACT_INPUT would make the
// received amount drift under the invoice by the fee.
const QUOTE_DEADLINE_MS = 30 * 60_000;

// The payer may override the config'd slippage; the schema caps the range.
const slippageBps = (override?: number): number =>
  override ?? Number(config.get<string>('nearIntentsSlippageBps'));

// The 1Click confidentiality level, per the API's own enum: 'public' routes normally,
// 'basic'/'advanced' settle the swap on NEAR's private execution layer, hiding the route and
// amounts mid-swap. The caller may override the config'd default; the schema validates the
// values.
export type OneClickConfidentiality = 'public' | 'basic' | 'advanced';

// The levels our API accepts today - the schema's single source. 'advanced' stays out until
// the embedded-balances follow-up (holding funds inside the intents system is a custody
// decision); the type above still mirrors the vendor's full enum.
export const SUPPORTED_CONFIDENTIALITY_LEVELS = ['public', 'basic'] as const;

const confidentialityLevel = (override?: OneClickConfidentiality): OneClickConfidentiality =>
  override ?? config.get<OneClickConfidentiality>('nearIntentsConfidentiality');

// POST /v0/quote request body, per the API reference. Every field is required there except
// confidentiality, which the API defaults to 'public' - sent explicitly here anyway.
export type OneClickQuoteRequest = {
  dry: boolean;
  swapType: 'EXACT_INPUT' | 'EXACT_OUTPUT';
  slippageTolerance: number;
  confidentiality?: OneClickConfidentiality;
  originAsset: string;
  depositType: 'ORIGIN_CHAIN';
  destinationAsset: string;
  amount: string;
  refundTo: string;
  refundType: 'ORIGIN_CHAIN';
  recipient: string;
  recipientType: 'DESTINATION_CHAIN';
  deadline: string;
};

// POST /v0/quote response `quote` object. Optionality follows the API reference:
// depositAddress and deadline only exist on committed (non-dry) quotes.
export type OneClickQuote = {
  depositAddress?: string;
  amountIn: string;
  amountInFormatted: string;
  amountInUsd: string;
  minAmountIn: string;
  amountOut: string;
  amountOutFormatted: string;
  amountOutUsd: string;
  minAmountOut: string;
  timeEstimate: number;
  deadline?: string;
  refundFee?: string;
};

export type OneClickQuoteResponse = {
  timestamp: string;
  signature: string;
  quoteRequest: OneClickQuoteRequest;
  quote: OneClickQuote;
};

const postQuote = async (body: OneClickQuoteRequest): Promise<OneClickQuoteResponse> => {
  const res = await fetch(`${apiUrl()}/quote`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });

  const raw = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) {
    // A 4xx is 1Click validating the request (bad refund/recipient address, unsupported
    // route) - the payer typed it, so they get the vendor's own reason instead of an
    // opaque 500. Anything else stays a plain server error.
    if (res.status < 500 && typeof raw.message === 'string') {
      throw new AppError(400, `1Click rejected the quote: ${raw.message}`);
    }

    throw new Error(`1Click /quote responded ${res.status}: ${JSON.stringify(raw).slice(0, 300)}`);
  }

  return raw as unknown as OneClickQuoteResponse;
};

// A payment into the treasury, one or more invoices per deposit: EXACT_OUTPUT of the summed
// invoice totals in the treasury asset's units, so the treasury receives exactly what is owed
// and the spread stays on the payer's side. Totals are summed in BigInt space - never as floats.
export const requestPaymentQuote = async (params: {
  invoices: Invoice[];
  originAsset: string;
  refundTo: string;
  dry: boolean;
  slippageTolerance?: number;
  confidentiality?: OneClickConfidentiality;
}): Promise<OneClickQuoteResponse> => {
  const treasuryAccount = config.get<string>('nearIntentsTreasuryAccount');
  if (!treasuryAccount) {
    throw new Error('NEAR_INTENTS_TREASURY_ACCOUNT is not configured');
  }

  const treasuryAsset = config.get<string>('nearIntentsTreasuryAsset');
  const decimals = await getAssetDecimals(treasuryAsset);
  const amount = params.invoices
    .reduce((sum, invoice) => sum + parseUnits(String(invoice.total_amount), decimals), 0n)
    .toString();

  return postQuote({
    dry: params.dry,
    swapType: 'EXACT_OUTPUT',
    slippageTolerance: slippageBps(params.slippageTolerance),
    confidentiality: confidentialityLevel(params.confidentiality),
    originAsset: params.originAsset,
    depositType: 'ORIGIN_CHAIN',
    destinationAsset: treasuryAsset,
    amount,
    refundTo: params.refundTo,
    refundType: 'ORIGIN_CHAIN',
    recipient: treasuryAccount,
    recipientType: 'DESTINATION_CHAIN',
    deadline: new Date(Date.now() + QUOTE_DEADLINE_MS).toISOString(),
  });
};

// A user swap: the user picks both sides and receives the funds themselves, so unlike the
// payment quote there is no treasury in the route and the amount is EXACT_INPUT (the user
// spends a known balance; the received amount carries the spread). The amount arrives as an
// integer string already in the origin asset's units.
export const requestUserSwapQuote = async (params: {
  dry: boolean;
  originAsset: string;
  destinationAsset: string;
  amount: string;
  refundTo: string;
  recipient: string;
  slippageTolerance?: number;
  confidentiality?: OneClickConfidentiality;
}): Promise<OneClickQuoteResponse> => postQuote({
  dry: params.dry,
  swapType: 'EXACT_INPUT',
  slippageTolerance: slippageBps(params.slippageTolerance),
  confidentiality: confidentialityLevel(params.confidentiality),
  originAsset: params.originAsset,
  depositType: 'ORIGIN_CHAIN',
  destinationAsset: params.destinationAsset,
  amount: params.amount,
  refundTo: params.refundTo,
  refundType: 'ORIGIN_CHAIN',
  recipient: params.recipient,
  recipientType: 'DESTINATION_CHAIN',
  deadline: new Date(Date.now() + QUOTE_DEADLINE_MS).toISOString(),
});

// A treasury payout: the treasury pays the invoiced amount out to a recipient - a withdrawal
// to the contractor, or a refund to the customer on cancellation. Origin is always the treasury
// asset on NEAR, EXACT_INPUT of the invoiced amount minus the configured fee, and
// a failed swap refunds to the treasury, so the invoice stays paid and is retryable.
export const requestTreasuryPayoutQuote = async (params: {
  invoice: Invoice;
  destinationAsset: string;
  recipient: string;
  dry: boolean;
  slippageTolerance?: number;
  confidentiality?: OneClickConfidentiality;
}): Promise<OneClickQuoteResponse> => {
  const treasuryAccount = config.get<string>('nearIntentsTreasuryAccount');
  if (!treasuryAccount) {
    throw new Error('NEAR_INTENTS_TREASURY_ACCOUNT is not configured');
  }

  const treasuryAsset = config.get<string>('nearIntentsTreasuryAsset');
  const decimals = await getAssetDecimals(treasuryAsset);

  const feeBps = BigInt(config.get<string>('nearIntentsWithdrawalFeeBps'));
  const gross = parseUnits(String(params.invoice.total_amount), decimals);
  const amount = ((gross * (10000n - feeBps)) / 10000n).toString();

  return postQuote({
    dry: params.dry,
    swapType: 'EXACT_INPUT',
    slippageTolerance: slippageBps(params.slippageTolerance),
    confidentiality: confidentialityLevel(params.confidentiality),
    originAsset: treasuryAsset,
    depositType: 'ORIGIN_CHAIN',
    destinationAsset: params.destinationAsset,
    amount,
    refundTo: treasuryAccount,
    refundType: 'ORIGIN_CHAIN',
    recipient: params.recipient,
    recipientType: 'DESTINATION_CHAIN',
    deadline: new Date(Date.now() + QUOTE_DEADLINE_MS).toISOString(),
  });
};

// The pending statuses the active-payout unique index guards; kept next to it.
const ACTIVE_INTENT_STATUSES = [
  NearIntentStatusEnumType.PENDING_DEPOSIT,
  NearIntentStatusEnumType.KNOWN_DEPOSIT_TX,
  NearIntentStatusEnumType.PROCESSING,
];

// A withdrawal (contractor) and a refund (customer on cancellation) are the two ways the treasury
// pays a paid invoice out, and they are mutually exclusive - so both share every in-flight guard.
export const TREASURY_PAYOUT_PURPOSES = [
  NearIntentPurposeEnumType.WITHDRAWAL,
  NearIntentPurposeEnumType.REFUND,
];

// The payout gate holds on more than the plain active statuses: once the treasury transfer is
// out, a status this code cannot classify (1Click invents one -> UNKNOWN) or a partial credit
// (INCOMPLETE_DEPOSIT) is no proof the money is back - releasing the gate on either would let
// a second payout race the first one's funds. Kept in sync with the partial index WHERE.
const PAYOUT_GATE_STATUSES = [
  ...ACTIVE_INTENT_STATUSES,
  NearIntentStatusEnumType.UNKNOWN,
  NearIntentStatusEnumType.INCOMPLETE_DEPOSIT,
];

// At most one treasury payout may be in flight per invoice - the same backstop the
// uq_near_intents_open_treasury_payout partial index enforces. Both flows call this, so a
// withdrawal cannot start while a refund is mid-flight, and the reverse.
export const findActiveTreasuryPayout = async (invoiceId: string): Promise<NearIntent | null> =>
  AppDataSource.manager.findOne(NearIntent, {
    where: {
      withdrawalInvoice: { id: invoiceId },
      purpose: In(TREASURY_PAYOUT_PURPOSES),
      status: In(PAYOUT_GATE_STATUSES),
    },
  });

// A treasury payout that already reached SUCCESS has moved the funds. Success normally flips the
// invoice (a withdrawal closes it, a refund voids it), but that transition and a fresh payout
// request race - guarding on the settled intent closes the window before the sweep does, so an
// invoice is never both withdrawn and refunded, nor paid out twice.
export const findSettledTreasuryPayout = async (invoiceId: string): Promise<NearIntent | null> =>
  AppDataSource.manager.findOne(NearIntent, {
    where: {
      withdrawalInvoice: { id: invoiceId },
      purpose: In(TREASURY_PAYOUT_PURPOSES),
      status: NearIntentStatusEnumType.SUCCESS,
    },
  });

// At most one payment attempt in flight per invoice: a committed, unexpired quote covering any
// of these invoices blocks a second commit - two teammates paying the same batch would both
// transfer, and the second deposit would settle into the treasury with nothing left to flip.
// The settled side is guarded too (SUCCESS blocks in the window before the invoice leaves
// READY_TO_PAY). An expired pending quote does not block: past its deadline 1Click refunds any
// late deposit, so the payer may re-quote. Unlike the payout guard there is no cheap DB index
// across the link table, so this check is the gate - the residual window is two commits in the
// same instant.
export const findActivePaymentIntent = async (
  invoiceIds: string[],
): Promise<NearIntentPaymentInvoice | null> => AppDataSource.manager.findOne(NearIntentPaymentInvoice, {
  where: [
    {
      invoice: { id: In(invoiceIds) },
      intent: {
        purpose: NearIntentPurposeEnumType.PAYMENT,
        status: In(ACTIVE_INTENT_STATUSES),
        deadline: MoreThan(new Date()),
      },
    },
    {
      invoice: { id: In(invoiceIds) },
      intent: {
        purpose: NearIntentPurposeEnumType.PAYMENT,
        status: NearIntentStatusEnumType.SUCCESS,
      },
    },
  ],
});

// Treasury sends run one at a time ACROSS instances: NEAR nonces are per access key and must
// land in increasing order, so two concurrent sends racing the same key would kill one of the
// two. A Postgres advisory lock is the mutex every instance shares; the session scope means a
// crashed holder releases it automatically.
const TREASURY_SEND_LOCK_KEY = 810_204_401;

// The treasury deposits into the swap itself - the contractor sends nothing. NEP-141 asset
// ids are "nep141:<token contract id>". The transfer is signed once and its bytes persisted
// (committed) on the intent row BEFORE broadcasting: the nonce inside them is fixed, so the
// sweep can re-broadcast the same bytes after an ambiguous RPC error and the chain still
// executes the transfer at most once - the row always knows about any transaction that could
// move funds. The nonce is floored by every other pending payout's persisted nonce, so a
// send can never consume the nonce of signed bytes that have not landed yet.
export const submitTreasuryDeposit = async (intent: NearIntent): Promise<void> => {
  const treasuryAsset = config.get<string>('nearIntentsTreasuryAsset');
  const tokenContractId = treasuryAsset.split(':')[1];
  const treasuryAccount = config.get<string>('nearIntentsTreasuryAccount');

  const runner = AppDataSource.createQueryRunner();
  await runner.connect();
  try {
    await runner.query('SELECT pg_advisory_lock($1)', [TREASURY_SEND_LOCK_KEY]);

    // NEP-141 rejects a transfer to an account with no storage on the token contract. 1Click
    // reserves a fresh deposit address per quote, so register it first if needed - the same
    // guard the escrow withdrawal already relies on.
    const registered = await getViewFunctionResult('storage_balance_of', intent.deposit_address, tokenContractId);
    if (!registered) {
      await ftStorageDeposit(treasuryAccount, tokenContractId, intent.deposit_address);
    }

    const pending = await runner.manager.find(NearIntent, {
      where: {
        purpose: In(TREASURY_PAYOUT_PURPOSES),
        status: NearIntentStatusEnumType.PENDING_DEPOSIT,
        treasury_signed_tx: Not(IsNull()),
      },
    });
    const nonceFloor = pending
      .map(row => decodeSignedTxNonce(row.treasury_signed_tx!))
      .reduce((max, nonce) => (BigInt(nonce) > BigInt(max) ? nonce : max), '0');

    const { txHash, signedTx } = await signFtTransfer({
      signerAccountId: treasuryAccount,
      tokenContractId,
      receiverId: intent.deposit_address,
      amount: intent.amount_in,
      nonceFloor,
    });
    await runner.manager.update(NearIntent, { id: intent.id }, {
      treasury_tx_hash: txHash,
      treasury_signed_tx: signedTx,
    });

    const outcome = await broadcastSignedTx(signedTx);
    // The provider resolves even when the transfer executed and FAILED on chain, so the
    // outcome must be checked explicitly. A failed transfer moved nothing and its nonce is
    // consumed, so the row may safely leave the payout gate for a fresh attempt. Conditional
    // on the row still being the one we just sent (still pending, still carrying our bytes) so
    // a concurrent transition can't be clobbered - and the affected count is asserted.
    if (!isTxSuccess(outcome)) {
      const failed = await runner.manager.update(
        NearIntent,
        { id: intent.id, status: NearIntentStatusEnumType.PENDING_DEPOSIT, treasury_signed_tx: Not(IsNull()) },
        { status: NearIntentStatusEnumType.FAILED },
      );
      if (!failed.affected) {
        console.error(`[near-intents] treasury payout ${intent.deposit_address} failed on-chain but its row was already transitioned concurrently`);
      }
      throw new AppError(502, 'The treasury transfer failed on-chain - nothing was sent, please retry');
    }
  } finally {
    await runner.query('SELECT pg_advisory_unlock($1)', [TREASURY_SEND_LOCK_KEY]).catch(() => undefined);
    await runner.release();
  }
};

// The queryable projection of a committed quote - shared by every intent writer. Throws on a
// quote without a deposit address (only dry quotes lack one, and those are never persisted -
// a dry quote reserves nothing on the 1Click side, so there is nothing to track).
const quoteIntentFields = (response: OneClickQuoteResponse) => {
  const { quote, quoteRequest } = response;
  if (!quote.depositAddress) {
    throw new Error('1Click returned a committed quote without a deposit address');
  }

  return {
    deposit_address: quote.depositAddress,
    origin_asset: quoteRequest.originAsset,
    destination_asset: quoteRequest.destinationAsset,
    amount_in: quote.amountIn,
    amount_in_usd: quote.amountInUsd,
    amount_out: quote.amountOut,
    deadline: quote.deadline ? new Date(quote.deadline) : new Date(Date.now() + QUOTE_DEADLINE_MS),
    quote: response as unknown as Record<string, unknown>,
  };
};

// A treasury payout intent - a WITHDRAWAL, or the REFUND flavour of one - carrying the
// invoice it pays out and the signature that authorized it.
export const createWithdrawalNearIntent = async (
  response: OneClickQuoteResponse,
  withdrawalInvoice: Invoice,
  user: User,
  purpose: NearIntentPurposeEnumType.WITHDRAWAL | NearIntentPurposeEnumType.REFUND,
  withdrawalSignature: string,
): Promise<NearIntent> => AppDataSource.manager.save(
  AppDataSource.manager.create(NearIntent, {
    withdrawalInvoice,
    user,
    purpose,
    withdrawal_signature: withdrawalSignature,
    ...quoteIntentFields(response),
  }),
);

// A user swap carries no invoice and no authorization signature - the user spends their own
// funds to their own recipient.
export const createUserSwapIntent = async (
  response: OneClickQuoteResponse,
  user: User,
): Promise<NearIntent> => AppDataSource.manager.save(
  AppDataSource.manager.create(NearIntent, {
    user,
    purpose: NearIntentPurposeEnumType.USER_SWAP,
    ...quoteIntentFields(response),
  }),
);

// One committed quote settling one or more invoices: the intent row plus one link per invoice,
// each link snapshotting that invoice's share of the total at quote time - editing an invoice
// later must not change what the deposit paid for. One transaction, so a reserved deposit
// address can never exist half-linked.
export const createPaymentIntent = async (
  response: OneClickQuoteResponse,
  invoices: Invoice[],
  user: User,
): Promise<NearIntent> => AppDataSource.transaction(async manager => {
  const intent = await manager.save(manager.create(NearIntent, {
    withdrawalInvoice: null,
    user,
    purpose: NearIntentPurposeEnumType.PAYMENT,
    ...quoteIntentFields(response),
  }));

  await manager.save(invoices.map(invoice => manager.create(NearIntentPaymentInvoice, {
    intent,
    invoice,
    amount: String(invoice.total_amount),
  })));

  return intent;
});

// One lookup for every purpose: an intent is addressed by the deposit address 1Click keyed
// it under, and authorized by the user who requested the quote - which also keeps the
// deposit-submit proxy from being an open relay. A payment's invoice links and a payout's
// invoice relation ride along so an intent reaching SUCCESS can flip its invoices.
export const findUserIntent = async (
  userId: string,
  depositAddress: string,
): Promise<NearIntent | null> => AppDataSource.manager.findOne(NearIntent, {
  where: { deposit_address: depositAddress, user: { id: userId } },
  relations: { withdrawalInvoice: true, user: true, paymentInvoices: { invoice: true } },
});

// Conditionally flips one invoice and writes the changelog (attributed to the intent's own
// user) only when this call actually won the race - a poll and the sweep can settle the same
// intent concurrently, and only whoever flips the row records it.
const settleInvoiceStatus = async (
  user: User,
  invoice: Invoice,
  from: FindOptionsWhere<Invoice>['status'],
  to: InvoiceStatus,
): Promise<void> => {
  const flipped = await AppDataSource.manager.update(
    Invoice,
    { id: invoice.id, status: from },
    { status: to },
  );
  if (!flipped.affected) {
    return;
  }

  invoice.status = to;
  await createInvoiceChangelog(user, invoice, InvoiceChangelogType.UPDATED, invoice.status);
};

// Settling one payment's invoices is DB-only work, but a payment may link up to a hundred of
// them - bound the fan-out like every other batch in this codebase.
const SETTLE_CONCURRENCY = 10;

// What a settled intent means depends on its purpose: a PAYMENT reaching SUCCESS marks its
// linked invoices paid, a WITHDRAWAL reaching SUCCESS closes its invoice (the treasury has
// paid the contractor out). Shared by the status endpoint and the background sweep, so
// settlement behaves identically whether a browser is polling or nobody is watching.
export const applyIntentStatusEffects = async (intent: NearIntent): Promise<void> => {
  const { withdrawalInvoice, user } = intent;
  if (intent.status !== NearIntentStatusEnumType.SUCCESS || !user) {
    return;
  }

  // One deposit settling the linked invoices: each one settles whatever state it is in.
  // Links already loaded by the caller are reused (and their in-memory statuses updated);
  // the sweep loads them here.
  if (intent.purpose === NearIntentPurposeEnumType.PAYMENT) {
    const links = intent.paymentInvoices ?? await AppDataSource.manager.find(NearIntentPaymentInvoice, {
      where: { intent: { id: intent.id } },
      relations: { invoice: true },
    });
    await mapInChunks(links, SETTLE_CONCURRENCY, link =>
      settleInvoiceStatus(user, link.invoice, Not(InvoiceStatus.PAID), InvoiceStatus.PAID));

    return;
  }

  if (!withdrawalInvoice) {
    return;
  }

  // A WITHDRAWAL only closes an invoice that is still paid - a cancellation that voided it
  // mid-flight must not be overwritten.
  const transitionByPurpose: Partial<Record<
    NearIntentPurposeEnumType,
    { from: FindOptionsWhere<Invoice>['status']; to: InvoiceStatus }
  >> = {
    [NearIntentPurposeEnumType.WITHDRAWAL]: { from: InvoiceStatus.PAID, to: InvoiceStatus.CLOSED },
    // A refund only voids an invoice still paid - a contractor withdrawal that closed it mid-flight
    // must not be overwritten.
    [NearIntentPurposeEnumType.REFUND]: { from: InvoiceStatus.PAID, to: InvoiceStatus.REFUND },
  };
  const transition = transitionByPurpose[intent.purpose];
  if (!transition) {
    return;
  }

  await settleInvoiceStatus(user, withdrawalInvoice, transition.from, transition.to);
};

// POST /v0/deposit/submit is the docs' optional accelerator: telling 1Click the deposit tx
// hash lets it pick the transfer up before its own chain scanning would. Settlement does not
// depend on it, so a failure here is not an error worth surfacing to the payer.
export const submitDepositTx = async (
  depositAddress: string,
  txHash: string,
): Promise<void> => {
  const res = await fetch(`${apiUrl()}/deposit/submit`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ depositAddress, txHash }),
  });
  if (!res.ok) {
    throw new Error(`1Click /deposit/submit responded ${res.status}`);
  }
};

// GET /v0/status is keyed by deposit address. A status this code does not recognise is
// persisted as UNKNOWN with the raw value logged - see NearIntentStatusEnumType.
export const syncIntentStatus = async (intent: NearIntent): Promise<NearIntent> => {
  const res = await fetch(
    `${apiUrl()}/status?depositAddress=${encodeURIComponent(intent.deposit_address)}`,
    { headers: authHeaders() },
  );
  if (!res.ok) {
    throw new Error(`1Click /status responded ${res.status}`);
  }

  const body = await res.json() as { status?: string };
  if (!body.status) {
    return intent;
  }

  const known = (Object.values(NearIntentStatusEnumType) as string[]).includes(body.status);
  if (!known) {
    console.warn(`1Click returned an unrecognised intent status "${body.status}" for ${intent.deposit_address}`);
  }

  const next = known ? body.status as NearIntentStatusEnumType : NearIntentStatusEnumType.UNKNOWN;
  if (next !== intent.status) {
    intent.status = next;
    await AppDataSource.manager.save(intent);
  }

  return intent;
};
