import { type NextFunction, type Request, type Response } from 'express';
import puppeteer from 'puppeteer';
import { Between, In } from 'typeorm';
import { parse } from 'uuid';
import {
  InvoiceChangelogType,
  InvoicePaymentMethodEnumType,
  InvoiceReviewStatus,
  InvoiceStatus,
  OperationEnumType,
  ProtocolEnumType,
  RoleEnumType,
  SubscriptionItemEnumType,
  WalletAccountBalanceToken,
} from '../entities/model.entity';
import type User from '../entities/user.entity';
import type Tag from '../entities/tag.entity';
import { createInvoiceTransaction, findContractBy, findTransaction } from '../services/invoice-transactions.service';
import {
  addTagRelation,
  createInvoice,
  createInvoiceChangelog,
  createInvoiceDefaultReviewers,
  createTag,
  findInvoiceDocument,
  findInvoice,
  findInvoiceChangelogs,
  findInvoiceReceiverAccount,
  findInvoiceReviews,
  findInvoiceReviewsBy,
  findInvoices,
  findTagsByTitle,
  getInvoiceSearchParams,
  getUserInvoiceReview,
  isInvoiceApproved,
  isInvoiceEditable,
  isTagRelated,
  removeTagRelation,
  reviewInvoice,
} from '../services/invoices.service';
import {
  getMyInvoices,
  getTeamById,
  getUserById,
  getUserWallet,
  hasCurrentSubscriptionItem,
} from '../services/user.service';
import { type InvoiceInput, type TransactionDetails } from '../types/input/invoice';

import { parseAmount } from '../utils/amountParser';
import Email, { generateUrl } from '../utils/email';
import {
  addOrSubtractDays,
  addOrSubtractMonth,
  ERC20Protocols,
  getProtocolByToken,
  sendGtagEvent,
} from '../utils/helpers';
import { approveForWithdrawByProtocol, createInvoiceByProtocol } from '../utils/protocol-adapter';
import SlackNotifier from '../services/notifiers/slack-notifier';
import { getViewFunctionResult, sendStorageDeposit } from '../utils/protocols/near';
import { type UploadedFile } from 'express-fileupload';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import * as fs from 'fs';
import { S3 } from '@aws-sdk/client-s3';
import config from 'config';
import Document from '../entities/document.entity';
import { type Readable } from 'stream';
import Invoice from '../entities/invoice.entity';

const slackNotifier = new SlackNotifier();

export type ContractInvoiceReceiverBalance = {
  token_id?: WalletAccountBalanceToken | string;
  token?: WalletAccountBalanceToken;
  amount: string | BigInt;
};

export type ContractInvoice = {
  invoice_id: number[];
  receiver: {
    id: string;
    balance: ContractInvoiceReceiverBalance[];
  };
};

const INVOICE_ERROR_404_OR_403 = 'Payment request not found or action is not allowed';

export const prepareInvoiceForPaymentHandler = async (req: Request, res: Response) => {
  const { user } = res.locals;
  const { invoiceIds, tokenPrice } = req.body;

  for (const invoiceId of invoiceIds) {
    try {
      const invoice = await findInvoice({
        where: {
          id: invoiceId,
          ...getInvoiceSearchParams(user),
        },
        relations: { receiver: true, sender: true },
      });

      if (!invoice?.receiver_account_id || !invoice.total_amount) {
        return res.status(404).json({ message: INVOICE_ERROR_404_OR_403 });
      }

      const protocol = getProtocolByToken(invoice.token);
      if (invoice.created_on_blockchain || ProtocolEnumType.NEAR !== protocol) {
        continue;
      }

      const sInvoice: ContractInvoice = {
        invoice_id: Array.from(parse(invoice.id)),
        receiver: {
          id: invoice.receiver_account_id,
          balance: [{
            amount: parseAmount(
              (invoice.token === WalletAccountBalanceToken.USD_NEAR
                  ? parseFloat(
                    (invoice.total_amount / tokenPrice).toFixed(5),
                  )
                  : invoice.total_amount
              ).toString(),
              invoice.token,
            ),
            token_id: invoice.token === WalletAccountBalanceToken.USD_NEAR
              ? WalletAccountBalanceToken.NEAR
              : invoice.token,
          }],
        },
      };

      const transaction = await createInvoiceByProtocol(protocol, sInvoice);
      if (transaction?.wait) {
        await transaction.wait();
      }

      invoice.created_on_blockchain = true;
      invoice.token_price = tokenPrice;

      await invoice.save();
    } catch (err: any) {
      console.error('[invoice.controller.finalizeInvoiceCreationHandler]', err);

      return res.status(500).json({
        message: 'Payment request escrow creation failed',
      });
    }
  }

  return res.status(200).json({
    message: 'Payment request created in blockchain',
  });
};

export const createInvoiceHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoices, usePreviousInvoiceToken }: {
    invoices: InvoiceInput[];
    usePreviousInvoiceToken: boolean;
  } = req.body;
  const createdInvoices = [];

  if (Object.keys(req.body).length === 0 || invoices.length === 0) {
    return res.status(400).json({
      message: 'Request missing payment requests',
    });
  }

  try {
    for (const invoice of invoices) {
      if (!invoice.receiver || !invoice.sender) {
        continue;
      }

      const receiver: User = invoice.receiver.id === user.id ? user : await getUserById(invoice.receiver.id);
      const team = invoice.team?.id ? await getTeamById(invoice.team.id) : null;

      let sender;
      if (team?.owner) {
        sender = team?.owner;
      } else {
        sender = invoice.sender.id === user.id ? user : await getUserById(invoice.sender.id);
      }

      if (!sender) {
        return res.status(400).json({
          message: 'Payment request sender missing',
        });
      }

      if (!receiver) {
        return res.status(400).json({
          message: 'Payment request receiver missing',
        });
      }

      // Never inherit for an Intents invoice: it is denominated in USD by definition, and this
      // runs after the schema has validated the body, so copying a chain-bound token from the
      // previous invoice would slip past that check and leave payment_method saying intents
      // while the token says a chain.
      if (usePreviousInvoiceToken
        && invoice.payment_method !== InvoicePaymentMethodEnumType.NEAR_INTENTS) {
        const prevInvoice = await findInvoice({
          where: {
            sender: { id: sender.id },
            receiver: { id: receiver.id },
          },
          order: {
            created_at: 'desc',
          },
        });

        if (prevInvoice) {
          invoice.tokens = {
            [prevInvoice.token]: invoice.tokens[invoice.token],
          };
          invoice.token = prevInvoice.token;
        }
      }

      const createdInvoice = await createInvoice(
        {
          ...invoice,
          team,
          sender,
          receiver,
        },
        user.id,
      );
      await createInvoiceChangelog(user, createdInvoice, InvoiceChangelogType.CREATED, InvoiceStatus.DRAFT);

      void slackNotifier.sendNotification(
        `*${user.name} ${user.surname} (${user.email})* from *${createdInvoice.team?.name}* created invoice for *${receiver.name} ${receiver.surname} (${receiver.email})*.
        \nInvoice Id: *${createdInvoice.id}*`,
      ).catch();

      if (team) {
        await createInvoiceDefaultReviewers(user, createdInvoice, team);
      }

      const query = {
        where: { id: createdInvoice.id },
        relations: { sender: true, receiver: true, team: true },
        select: {
          sender: { id: true, name: true, surname: true, role: true, email: true },
          receiver: { id: true, name: true, surname: true, role: true, email: true, account_id: true, protocol: true },
        },
      };

      const invoiceWithNeededFields = await findInvoice(query);

      createdInvoices.push(invoiceWithNeededFields);
    }

    sendGtagEvent(req, 'invoice_created', { role: user.role });

    res.status(200).json({
      data: {
        invoices: createdInvoices,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const deleteInvoiceHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds } = req.body;

  for (const invoiceId of invoiceIds) {
    try {
      const invoice = await findInvoice({
        where: {
          id: invoiceId,
          ...getInvoiceSearchParams(user),
        },
        relations: {
          tags: true,
          receiver: true,
          documents: true,
        },
      });

      if (!invoice || !(await isInvoiceEditable(invoice, user))) {
        return res.status(404).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      if (![
        InvoiceStatus.PENDING,
        InvoiceStatus.READY_TO_PAY,
        InvoiceStatus.DRAFT,
        InvoiceStatus.IN_REVIEW,
      ].includes(invoice.status)) {
        return res.status(400).json({
          message: 'Payment request cannot be deleted',
        });
      }

      if (invoice.tags?.length) {
        for (const item of invoice.tags) {
          await removeTagRelation(item.id, invoice);
        }
      }

      if (invoice.documents?.length) {
        try {
          const s3 = new S3({
            region: config.get<string>('awsS3Region'),
          });

          await s3.deleteObjects({
            Bucket: config.get<string>('awsS3InvoiceDocumentsBucketName'),
            Delete: {
              Objects: invoice.documents.map(ia => ({ Key: ia.path })),
              Quiet: true,
            },
          });
        } catch (e) {
          console.error('[invoice.controller.deleteInvoice] S3', e);
        }
      }

      await invoice.remove();
    } catch (e) {
      console.error('[invoice.controller.deleteInvoice]', e);

      return next(e);
    }
  }

  res.status(200).json({
    message: `Invoice${invoiceIds.length > 1 ? 's' : ''} deleted`,
  });
};

export const getInvoicesForCheckoutHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { invoiceIds } = req.body;

    const invoices = await findInvoices({
      where: {
        id: In(invoiceIds),
        status: InvoiceStatus.READY_TO_PAY,
        ...getInvoiceSearchParams(user),
      },
      relations: {
        receiver: true,
      },
    });

    if (!invoices.length) {
      return res.status(404).json({
        message: 'Ready to pay payment requests not found',
      });
    }

    const [invoice] = invoices;

    // NEAR Intents invoices settle through the Intents treasury, not the per-chain escrow
    // contracts, and they carry no chain to look a contract up by. Refuse rather than fall
    // through: getProtocolByToken defaults to ETH for an unrecognised token, so without this
    // an intents invoice would silently be handed the Ethereum escrow contract.
    if (invoice.payment_method === InvoicePaymentMethodEnumType.NEAR_INTENTS) {
      return res.status(400).json({
        message: 'NEAR Intents payment requests are not paid through the escrow contracts',
      });
    }

    const protocol = getProtocolByToken(invoice.token);
    const contract = await findContractBy(
      protocol === ProtocolEnumType.NEAR
        ? {
          protocol,
          type: user.team.contract_type,
        } : {
          protocol,
          type: user.team.contract_type,
          fee_percent: user.team.contract_fee_percent,
        },
    );

    res.status(200).json({
      invoices,
      contract: contract?.address,
      feePercent: Number(contract?.fee_percent ?? 0),
    });
  } catch (err: any) {
    console.error('[invoice.controller.getInvoicesForCheckoutHandler]', err);

    next(err);
  }
};

export const updateInvoice = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;

  if (req.body.status === InvoiceStatus.PENDING && req.body.total_amount === 0) {
    return res.status(400).json({
      message: 'Total amount cant be nil',
    });
  }

  try {
    const query = {
      where: {
        id: req.body.id,
        ...getInvoiceSearchParams(user),
      },
      relations: {
        receiver: true,
        sender: true,
        team: true,
        tags: {
          user: true,
          team: true,
        },
        documents: true,
      },
      order: {
        tags: {
          created_at: 'asc',
        },
      },
    };
    const invoice: any = await findInvoice(query);

    if (!invoice || !(invoice.status === InvoiceStatus.PAID || await isInvoiceEditable(invoice, user))) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    if (req.body.status === InvoiceStatus.PENDING && invoice.team && invoice.team.approvalsRequired > 0) {
      const currentTotal = WalletAccountBalanceToken.USD_NEAR === req.body.token
        ? req.body.total_amount
        : req.body.total_amount * req.body.token_price;

      if (currentTotal >= invoice.team.approvalThreshold) {
        const isTokensSame = JSON.stringify(invoice.tokens) === JSON.stringify(req.body.tokens);

        if (!isTokensSame) {
          const invoiceReviews = await findInvoiceReviewsBy({
            invoice: {
              id: invoice.id,
            },
            status: In([InvoiceReviewStatus.APPROVED, InvoiceReviewStatus.REJECTED]),
          });

          for (const invoiceReview of invoiceReviews) {
            invoiceReview.status = InvoiceReviewStatus.AWAITING;
            invoiceReview.comment = null;

            await invoiceReview.save();
          }
        }

        req.body.status = await isInvoiceApproved(invoice.id, invoice.team)
          ? InvoiceStatus.PENDING
          : InvoiceStatus.IN_REVIEW;
      }
    }

    const transactions = [];
    if (![InvoiceStatus.CLOSED, InvoiceStatus.REFUND].includes(invoice.status)
      && [InvoiceStatus.CLOSED, InvoiceStatus.REFUND].includes(req.body.status)
      && req.body.transaction
    ) {
      const transaction = await createInvoiceTransaction(user, invoice.team, [invoice], req.body.transaction as TransactionDetails, invoice.token_price);

      transactions.push(transaction);

      // Slack notification
      void slackNotifier.sendNotification(
        `*${user.name} ${user.surname} (${user.email})* from *${invoice.team?.name}* made a *${user.role === RoleEnumType.CONTRACTOR ? 'withdraw' : 'refund'}* transaction.
        \nInvoice Id: *${invoice.id}*
        \nTransaction Id: *${transaction.id}*
        \nProtocol: *${transaction.protocol}*`,
      ).catch();
    }

    const invoiceStatusBefore = invoice.status;

    // The create schema already refuses an Intents invoice denominated in anything but USD.
    // Enforce it here too: token is editable after creation, so without this an Intents invoice
    // could be moved onto a chain-bound token and would then look like an escrow invoice to
    // getProtocolByToken while still settling through the treasury.
    if (
      invoice.payment_method === InvoicePaymentMethodEnumType.NEAR_INTENTS
      && req.body.token !== undefined
      && req.body.token !== WalletAccountBalanceToken.USD_NEAR
    ) {
      return res.status(400).json({
        message: 'A NEAR Intents payment request must stay denominated in USD',
      });
    }

    // Settlement on an intents invoice is server-owned: the payment flow marks it paid and
    // the withdrawal flow closes it, both off a 1Click status this server verified. The
    // client may not drive a settlement status - neither set one (fake settlement) nor move
    // away from one (a downgrade from paid would reopen a closed withdrawal invariant).
    if (
      invoice.payment_method === InvoicePaymentMethodEnumType.NEAR_INTENTS
      && req.body.status !== undefined
      && req.body.status !== invoice.status
      && (
        [InvoiceStatus.PAID, InvoiceStatus.CLOSED].includes(req.body.status)
        || [InvoiceStatus.PAID, InvoiceStatus.CLOSED].includes(invoice.status)
      )
    ) {
      return res.status(400).json({
        message: 'NEAR Intents payment requests settle from verified intent status only',
      });
    }

    Object.keys(req.body).forEach(key => {
      if ([
        'status',
        'total_amount',
        'comment',
        'token',
        'tokens',
        'custom_invoice_id',
        // payment_method is deliberately absent. It decides which rail the invoice settles on,
        // and the customer is shown a different payment UI per rail, so it is fixed at creation.
        // Switching it on an invoice that is already awaiting payment would change where the
        // customer is meant to send funds after they have been told.
      ].includes(key)) {
        invoice[key] = req.body[key];
      }
    });

    const protocol = getProtocolByToken(invoice.token);
    if (invoice.status === InvoiceStatus.PENDING) {
      let receiverAccountId;
      if (invoice.receiver.id === user.id && req.body.receiver_account_id) {
        const receiverWallet = await getUserWallet({
          user: {
            id: invoice.receiver.id,
          },
          account: req.body.receiver_account_id,
          protocol: ERC20Protocols.includes(protocol)
            ? In(ERC20Protocols)
            : protocol,
        });

        if (receiverWallet) {
          receiverAccountId = receiverWallet.account;
        }
      }

      if (!receiverAccountId) {
        receiverAccountId = await findInvoiceReceiverAccount(invoice);
      }

      if (receiverAccountId) {
        invoice.receiver_account_id = receiverAccountId;
        invoice.status = InvoiceStatus.READY_TO_PAY;
      } else {
        invoice.receiver_account_id = null;
      }

      // Send email for contractor to connect their wallet
      if (!invoice.receiver_account_id && invoice.receiver?.id !== invoice.author) {
        const invoiceLink = generateUrl(`invoice/${invoice.id}`);

        await new Email(invoice.receiver, invoiceLink, '15').sendConnectWalletForContractor(
          invoice.team.name,
          protocol.toUpperCase(),
        );
      }
    }

    await invoice.save();

    if (invoiceStatusBefore !== invoice.status) {
      await createInvoiceChangelog(user, invoice, InvoiceChangelogType.UPDATED, invoice.status);
    }

    invoice.tags = invoice.tags?.filter((tag: Tag) => isTagRelated(tag, user));
    invoice.transactions = transactions;

    if (invoice.status === InvoiceStatus.READY_TO_PAY) {
      void slackNotifier.sendNotification(
        `*${user.name} ${user.surname} (${user.email})* from *${invoice.team?.name}* invoice awaiting payment for *${invoice.receiver?.name} ${invoice.receiver?.surname} (${invoice.receiver?.email})*
        \nInvoice Id: *${invoice.id}*`,
      ).catch();
    }

    return res.status(200).json({
      data: {
        invoice,
        review: await getUserInvoiceReview(invoice, user),
      },
    });
  } catch (e) {
    console.error('[invoice.controller.updateInvoice]', e);

    next(e);
  }
};

export const updateInvoicesReadyToPay = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds, transactionDetails, tokenPrice } = req.body;
  const invoices: Invoice[] = [];

  let isDirectPayment = false;
  let transactions = [];

  for (const [index, invoiceId] of invoiceIds.entries()) {
    try {
      const query = {
        where: {
          id: invoiceId,
          status: isDirectPayment
            ? In([InvoiceStatus.READY_TO_PAY, InvoiceStatus.CLOSED])
            : InvoiceStatus.READY_TO_PAY,
          ...getInvoiceSearchParams(user),
        },
        relations: {
          receiver: true,
          sender: true,
        },
      };
      const invoice = await findInvoice(query);

      if (!invoice) {
        return res.status(404).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      // Intents invoices are never paid through this escrow-checkout callback - they settle
      // when the backend sees SUCCESS from 1Click. Trusting a client tx report here would
      // let an invoice be marked paid with no funds received, and then withdrawn.
      if (invoice.payment_method === InvoicePaymentMethodEnumType.NEAR_INTENTS) {
        return res.status(400).json({
          message: 'NEAR Intents payment requests settle from verified intent status only',
        });
      }

      if (hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.SMART_CONTRACT)) {
        const [firstTransaction] = transactionDetails

        invoice.status = InvoiceStatus.PAID;
        invoice.contract = firstTransaction.contract;
      } else {
        invoice.status = InvoiceStatus.CLOSED;
      }

      invoice.created_on_blockchain = true;
      invoice.sender_account_id = user.account_id;
      invoice.token_price = tokenPrice;

      await invoice.save();
      await createInvoiceChangelog(user, invoice, InvoiceChangelogType.UPDATED, invoice.status);

      invoices.push(invoice);

      const protocol = getProtocolByToken(invoice.token);
      const invoiceLink = generateUrl(`invoice/${invoice.id}`);

      if (hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.SMART_CONTRACT)) {
        await new Email(invoice.receiver, invoiceLink, '11').sendInvoiceReadyForWithdraw(protocol);
      } else {
        isDirectPayment = true

        await new Email(invoice.receiver, invoiceLink, '12').sendInvoicePaidDirectly();
      }

      if (isDirectPayment) {
        // Here we are considering that our invoice index are the same as transaction indexes
        // it should be true in case of length matching
        // @todo match by invoice ids later
        if (transactionDetails.length === invoiceIds.length) {
          transactions.push(
            await createInvoiceTransaction(
              user,
              user.team,
              [invoice],
              transactionDetails[index],
              tokenPrice
            )
          )
        } else {
          void slackNotifier.sendNotification(
            `*${user.name} ${user.surname} (${user.email})* from *${user.team?.name}* made a DIRECT *payment* transaction.
          \nLooks like we was not able save the transactions :neutral_face:
          \nWe have mismatch in number of transactions and invoices ${invoices.length} != ${transactions.length}*
          \nInvoice Ids: *${invoiceIds.join(' | ')}*`,
          ).catch();
        }
      }
    } catch (e) {
      console.error('[invoice.controller.updateInvoice]', e);

      return next(e);
    }
  }

  if (!isDirectPayment) {
    const [tDetails] = transactionDetails

    transactions.push(
      await createInvoiceTransaction(user, user.team, invoices, tDetails, tokenPrice)
    );
  }

  for (const transaction of transactions) {
    // Slack notification
    void slackNotifier.sendNotification(
      `*${user.name} ${user.surname} (${user.email})* from *${user.team?.name}* made a *payment* transaction.
    \nTransaction Id: *${transaction.id}*
    \nInvoice Ids: *${invoiceIds.join(' | ')}*
    \nProtocol: *${transaction.protocol}*`,
    ).catch();
  }

  res.status(200).json();
};

export const updateInvoicesAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds, accountId } = req.body;

  const userWallet = await getUserWallet({
    user: {
      id: user.id,
    },
    account: accountId,
  });
  if (!userWallet) {
    return res.status(404).json({
      message: 'Selected wallet account not found',
    });
  }

  for (const id of invoiceIds) {
    try {
      const query = {
        where: {
          id,
          status: InvoiceStatus.READY_TO_PAY,
          receiver: {
            id: user.id,
          },
        },
      };
      const invoice = await findInvoice(query);

      if (!invoice) {
        return res.status(404).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      invoice.receiver_account_id = userWallet.account;

      await invoice.save();
    } catch (e) {
      console.error('[invoice.controller.updateInvoicesAccount]', e);

      return next(e);
    }
  }

  res.status(200).json();
};

export const cloneInvoice = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds } = req.body;

  let status = InvoiceStatus.READY_TO_PAY;
  if (user.team && user.team.approvalsRequired > 0) {
    status = InvoiceStatus.DRAFT;
  }

  let lastCloned;
  for (const invoiceId of invoiceIds) {
    try {
      const query = {
        where: {
          id: invoiceId,
          ...getInvoiceSearchParams(user),
        },
        relations: {
          receiver: true,
          sender: true,
          tags: {
            user: true,
            team: true,
          },
          team: true,
        },
        order: {
          tags: {
            created_at: 'asc',
          },
        },
      };

      const invoice: any = await findInvoice(query);
      if (!invoice) {
        return res.status(400).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      if (![InvoiceStatus.PAID, InvoiceStatus.CLOSED, InvoiceStatus.REFUND].includes(invoice.status)) {
        return res.status(400).json({
          message: 'Current payment request status is not allowed to be cloned',
        });
      }

      invoice.tags = invoice.tags?.filter((tag: Tag) => isTagRelated(tag, user));

      lastCloned = await createInvoice(
        {
          ...invoice,
          status: invoice.receiver_account_id ? status : InvoiceStatus.DRAFT,
        },
        user.id,
      );
      await createInvoiceChangelog(user, lastCloned, InvoiceChangelogType.CREATED, status);

      void slackNotifier.sendNotification(
        `*${user.name} ${user.surname} (${user.email})* from *${invoice.team?.name}* cloned invoice for *${invoice.receiver?.name} ${invoice.receiver?.surname} (${invoice.receiver?.email})*
        \nInvoice Id: *${lastCloned.id}*`,
      ).catch();

      if (invoice.team) {
        await createInvoiceDefaultReviewers(user, lastCloned, invoice.team);
      }
    } catch (e) {
      return next(e);
    }
  }

  return res.status(200).json({
    invoice: lastCloned,
  });
};

export const archiveInvoice = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds, archive } = req.body;

  for (const invoiceId of invoiceIds) {
    try {
      const query = {
        where: {
          id: invoiceId,
          ...getInvoiceSearchParams(user),
        },
      };

      const invoice: any = await findInvoice(query);
      if (!invoice) {
        return res.status(400).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      if (user.role === RoleEnumType.CONTRACTOR) {
        invoice.archived_for_receiver = Boolean(archive);
      } else {
        invoice.archived_for_team = Boolean(archive);
      }

      await invoice.save();
    } catch (e) {
      return next(e);
    }
  }

  return res.status(200).json({
    message: `Invoice${invoiceIds.length > 1 ? 's' : ''} ${archive ? '' : 'un'}archived`,
  });
};

export const reviewInvoiceHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceIds, status, comment } = req.body;

  if (!user.team) {
    return res.status(400).json({
      message: INVOICE_ERROR_404_OR_403,
    });
  }

  for (const invoiceId of invoiceIds) {
    try {
      const query = {
        where: {
          id: invoiceId,
          ...getInvoiceSearchParams(user),
        },
        relations: {
          sender: true,
          receiver: true,
        },
      };

      const invoice: any = await findInvoice(query);
      if (!invoice || invoice.author === user.id) {
        return res.status(400).json({
          message: INVOICE_ERROR_404_OR_403,
        });
      }

      if (invoice.status !== InvoiceStatus.IN_REVIEW) {
        continue;
      }

      await reviewInvoice(invoice, user, status, comment);

      if (status === InvoiceReviewStatus.REJECTED) {
        const invoiceLink = generateUrl(`invoice/${invoice.id}`);
        const invoiceOwner = await getUserById(invoice.author);

        await new Email(invoiceOwner!, invoiceLink, '13')
          .sendInvoiceRejected(comment || 'without comment');
      }
    } catch (e) {
      return next(e);
    }
  }

  return res.status(200).json({
    message: `Invoice${invoiceIds.length > 1 ? 's' : ''} ${status === InvoiceReviewStatus.AWAITING
      ? 'review revoked'
      : status
    }`,
  });
};

export const getInvoiceHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const invoiceId = req.params.id;

  try {
    const query = {
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
      relations: {
        sender: true,
        receiver: true,
        tags: {
          user: true,
          team: true,
        },
        team: true,
        documents: true,
      },
      select: {
        sender: { id: true, name: true, surname: true, role: true, email: true },
        receiver: {
          id: true,
          name: true,
          surname: true,
          role: true,
          email: true,
          account_id: true,
          protocol: true,
          address: true,
        },
      },
      order: {
        tags: {
          created_at: 'asc',
        },
      },
    };

    const invoice = await findInvoice(query);
    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    const transaction = await findTransaction({
      where: {
        invoices: {
          id: invoice.id,
        },
        operation: In(user.role === 'company'
          ? [OperationEnumType.PAYMENT, OperationEnumType.REFUND]
          : [OperationEnumType.WITHDRAWAL],
        ),
      },
      order: {
        created_at: 'desc',
      },
    });
    invoice.transactions = transaction ? [transaction] : [];
    invoice.tags = invoice.tags?.filter(tag => isTagRelated(tag, user));

    res.status(200).json({
      data: {
        invoice,
        review: await getUserInvoiceReview(invoice, user),
      },
    });
  } catch (err: any) {
    console.error('[invoice.controller.getInvoiceHandler]', err);

    next(err);
  }
};

export const getInvoiceReviewsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const invoiceId = req.params.id;
  const { user } = res.locals;

  if (user.role !== RoleEnumType.COMPANY) {
    return res.status(400).json({
      message: 'Wrong user role',
    });
  }

  try {
    const query = {
      where: {
        invoice: {
          id: invoiceId,
        },
      },
      relations: {
        reviewer: true,
      },
      select: {
        reviewer: { name: true, surname: true, email: true },
      },
    };

    const reviews = await findInvoiceReviews(query);

    res.status(200).json({
      reviews,
    });
  } catch (err: any) {
    console.error('[invoice.controller.getInvoiceReviewsHandler]', err);

    next(err);
  }
};

export const getInvoiceChangelogsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const invoiceId = req.params.id;
  const { user } = res.locals;

  try {
    const query = {
      where: {
        invoice: {
          id: invoiceId,
        },
        type: In(
          user.role === RoleEnumType.COMPANY
            ? Object.values(InvoiceChangelogType)
            : [InvoiceChangelogType.CREATED, InvoiceChangelogType.UPDATED],
        ),
      },
      relations: {
        user: true,
      },
      select: {
        user: { id: true, name: true, surname: true, email: true },
      },
      order: {
        created_at: 'desc',
      },
    };

    const changelogs = await findInvoiceChangelogs(query);

    res.status(200).json({
      changelogs,
    });
  } catch (err: any) {
    console.error('[invoice.controller.getInvoiceChangelogHandler]', err);

    next(err);
  }
};

export const approveInvoiceWithdrawalHandler = async (
  req: Request,
  res: Response,
) => {
  const { user } = res.locals;
  const { invoiceId } = req.body;
  const query = {
    where: { id: invoiceId, 'receiver.id': user.id },
    relations: { receiver: true },
  };

  const invoice = await findInvoice(query);

  if (!invoice) {
    return res.status(404).json({
      message: INVOICE_ERROR_404_OR_403,
    });
  }

  if (invoice.is_approved_to_withdraw) {
    return res.status(200).json({
      message: 'Payment request escrow approved for withdrawal',
    });
  }

  const protocol = getProtocolByToken(invoice.token);

  if (protocol === ProtocolEnumType.NEAR) {
    try {
      if (invoice.receiver_account_id) {
        console.log('[invoice.controller.approveInvoiceWithdrawalHandler] Storage deposit start.');

        const storageBalance = await getViewFunctionResult(
          'storage_balance_of',
          invoice.receiver_account_id,
          invoice.token,
        );

        if (storageBalance === null) {
          console.log('[invoice.controller.approveInvoiceWithdrawalHandler] Storage deposit drop required.');

          await sendStorageDeposit(invoice.receiver_account_id, invoice.token);
        }

        console.log('[invoice.controller.approveInvoiceWithdrawalHandler] Storage deposit end.');
      }
    } catch (err: any) {
      console.error('[invoice.controller.approveInvoiceWithdrawalHandler]', err);
    }

    try {
      const transaction = await approveForWithdrawByProtocol(protocol, Array.from(parse(invoiceId)));
      if (transaction?.wait) {
        await transaction.wait();
      }
    } catch (err: any) {
      console.error('[invoice.controller.approveInvoiceWithdrawalHandler-approveForWithdrawByProtocol]', err);

      return res.status(500).json({
        message: 'Payment request escrow withdraw approval might have failed, please try again later or contact support',
      });
    }
  }

  invoice.is_approved_to_withdraw = true;

  await invoice.save();

  res.status(200).json({
    message: 'Payment request escrow approved for withdrawal',
  });
};

export const exportInvoicePdfHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;

  let authorization = '';
  if (req.headers.authorization?.startsWith('Bearer')) {
    authorization = req.headers.authorization.split(' ')[1];
  }

  const invoice: any = await findInvoice({
    where: {
      id: req.body.id,
      ...getInvoiceSearchParams(user),
    },
  });

  if (!invoice
    || !authorization
    || ![
      InvoiceStatus.PAID,
      InvoiceStatus.CLOSED,
      InvoiceStatus.REFUND,
    ].includes(invoice.status)
  ) {
    return res.status(404).json({
      message: INVOICE_ERROR_404_OR_403,
    });
  }

  const filename = `invoice-${invoice.invoice_id}-${invoice.status}-${invoice.id}.pdf`;

  try {
    const browser = await puppeteer.launch({
      headless: true,
      ignoreHTTPSErrors: true,
      product: 'firefox',
    });
    const [page] = await browser.pages();

    await page.goto(generateUrl(`print/invoice/${invoice.id}`), {
      waitUntil: 'domcontentloaded',
    });
    await page.evaluate(token => {
      localStorage.setItem('auth', token);
    }, authorization);
    await page.waitForSelector('.print');

    const buffer = await page.pdf({
      format: 'A4',
    });

    await browser.close();

    res.attachment(filename);
    res.type('application/octet-stream; charset=utf-8');

    res.send(buffer);
  } catch (err: any) {
    next(err);
  }
};

export const searchTagHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { search } = req.body;

  try {
    const tags = await findTagsByTitle(search, user);

    res.status(200).json({ tags });
  } catch (err: any) {
    next(err);
  }
};

export const createTagHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceId, title } = req.body;

  try {
    const invoice: any = await findInvoice({
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
    });

    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    const tag = await createTag(user, invoice, title);

    res.status(200).json({ tag });
  } catch (err: any) {
    next(err);
  }
};

export const updateTagHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceId, id } = req.body;

  try {
    const invoice: any = await findInvoice({
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
    });

    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    const tag = await addTagRelation(id, invoice);

    res.status(200).json({ tag });
  } catch (err: any) {
    next(err);
  }
};

export const deleteTagHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { id, invoiceId } = req.body;

  try {
    const invoice: any = await findInvoice({
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
    });

    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    await removeTagRelation(id, invoice);

    res.status(200).json();
  } catch (err: any) {
    next(err);
  }
};

export const uploadDocumentHandler = async (
  req: Request,
  res: Response,
) => {
  const { user } = res.locals;

  try {
    const query = {
      where: {
        id: req.headers.invoice ?? '',
        ...getInvoiceSearchParams(user),
      },
      relations: {
        documents: true,
      },
    };

    const invoice: any = await findInvoice(query);
    if (!invoice) {
      return res.json({
        success: false,
        message: INVOICE_ERROR_404_OR_403,
        payload: {},
      });
    }

    const file = req.files?.file as UploadedFile;
    if (!file) {
      return res.json({
        success: false,
        message: 'There was no file found in request',
        payload: {},
      });
    }

    if (invoice.documents.length >= 5) {
      return res.json({
        success: false,
        message: 'Only 5 documents allowed per payment request',
        payload: {},
      });
    }

    const blob = fs.readFileSync(file.tempFilePath);
    const path = `${randomUUID()}${extname(file.name)}`;

    const s3 = new S3({
      region: config.get<string>('awsS3Region'),
    });

    await s3.putObject({
      Bucket: config.get<string>('awsS3InvoiceDocumentsBucketName'),
      Key: path,
      Body: blob,
    });

    const document = new Document();

    document.owner = user;
    document.invoice = invoice;
    document.path = path;
    document.md5 = file.md5;
    document.mimetype = file.mimetype;
    document.size = file.size;
    document.name = file.name;

    await document.save();

    try {
      await file.mv('/dev/null');
    } catch (e) {
      console.log('[invoice.controller.uploadDocumentHandler] File move', e);
    }

    return res.json({
      success: true,
      message: 'File was uploaded successfully',
      payload: {
        id: document.id,
      },
    });
  } catch (err: any) {
    console.log('[invoice.controller.uploadDocumentHandler]', err);

    res.json({
      status: false,
      message: 'Unexpected problem',
      payload: {},
    });
  }
};

export const deleteDocumentHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { invoiceId, id } = req.body;

  try {
    const invoice = await findInvoice({
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
    });
    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    const invoiceDocument = await findInvoiceDocument({
      where: {
        invoice: {
          id: invoice.id,
        },
        id,
      },
    });
    if (!invoiceDocument) {
      return res.status(404).json({
        message: 'Payment request attachment not found',
      });
    }

    const s3 = new S3({
      region: config.get<string>('awsS3Region'),
    });

    await s3.deleteObject({
      Bucket: config.get<string>('awsS3InvoiceDocumentsBucketName'),
      Key: invoiceDocument.path,
    });

    await invoiceDocument.remove();

    res.status(200).json({
      message: 'Payment request attachment removed',
    });
  } catch (err: any) {
    next(err);
  }
};

export const downloadDocumentHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;
  const { id, invoiceId } = req.body;

  try {
    const invoice = await findInvoice({
      where: {
        id: invoiceId,
        ...getInvoiceSearchParams(user),
      },
    });
    if (!invoice) {
      return res.status(404).json({
        message: INVOICE_ERROR_404_OR_403,
      });
    }

    const invoiceDocument = await findInvoiceDocument({
      where: {
        id,
        invoice: {
          id: invoice.id,
        },
      },
    });
    if (!invoiceDocument) {
      return res.status(404).json({
        message: 'Payment request attachment not found',
      });
    }

    const s3 = new S3({
      region: config.get<string>('awsS3Region'),
    });

    const response = await s3.getObject({
      Bucket: config.get<string>('awsS3InvoiceDocumentsBucketName'),
      Key: invoiceDocument.path,
    });

    res.contentType(invoiceDocument.mimetype);
    res.attachment(invoiceDocument.name);

    const stream = response.Body as Readable;
    stream.on('data', chunk => res.write(chunk));
    stream.once('end', () => {
      res.end();
    });
    stream.once('error', () => {
      res.end();
    });
  } catch (err: any) {
    next(err);
  }
};

export const contractorWithdrawReminderHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.log('[invoice.contractorWithdrawReminderHandler] Init');

  try {
    const threeDaysAgo = addOrSubtractDays(new Date(), 3);
    const weekAgo = addOrSubtractDays(new Date(), 7);
    const monthAgo = addOrSubtractMonth(new Date(), 1);

    const periods = [threeDaysAgo, weekAgo, monthAgo];

    periods.map(date => date.setUTCHours(0, 0, 0, 0));

    const [threeDaysAgoStart, weekAgoStart, monthAgoStart] = periods.map(date => date.toISOString());

    periods.map(date => date.setUTCHours(23, 59, 59, 999));

    const [threeDaysAgoEnd, weekAgoEnd, monthAgoEnd] = periods.map(date => date.toISOString());

    console.log('[invoice.contractorWithdrawReminderHandler] 3 days period', threeDaysAgoStart, threeDaysAgoEnd);
    console.log('[invoice.contractorWithdrawReminderHandler] week period', weekAgoStart, weekAgoEnd);
    console.log('[invoice.contractorWithdrawReminderHandler] month period', monthAgoStart, monthAgoEnd);

    const paidInvoices = await getMyInvoices({
      where: [{
        status: InvoiceStatus.PAID,
        updated_at: Between(threeDaysAgoStart, threeDaysAgoEnd),
      }, {
        status: InvoiceStatus.PAID,
        updated_at: Between(weekAgoStart, weekAgoEnd),
      }, {
        status: InvoiceStatus.PAID,
        updated_at: Between(monthAgoStart, monthAgoEnd),
      }],
      relations: { receiver: true },
    });

    console.log(`[invoice.contractorWithdrawReminderHandler] Invoices count - ${paidInvoices.length} (${paidInvoices.map(invoice => invoice.id).join(', ')})`);

    const authLink = generateUrl('');
    const emails: string[] = [];

    for (const invoice of paidInvoices) {
      if (emails.includes(invoice.receiver.email)) {
        continue;
      }

      const email = new Email(invoice.receiver, authLink, '17');

      void email.sendContractorWithdrawReminder()
        .catch(err => {
          console.error(err);
        });

      emails.push(invoice.receiver.email);
    }

    console.log('[invoice.contractorWithdrawReminderHandler] Complete');
    console.log(`[invoice.contractorWithdrawReminderHandler] Emails sent - ${emails.length} (${emails.join(', ')})`);

    res.status(200).json();
  } catch (err: any) {
    next(err);
  }
};
