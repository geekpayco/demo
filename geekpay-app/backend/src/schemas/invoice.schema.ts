import {
  ContractEnumType, InvoicePaymentMethodEnumType, InvoiceReviewStatus, InvoiceStatus,
  OperationEnumType,
  ProtocolEnumType,
  WalletAccountBalanceToken,
  WalletEnumType, NearIntentPurposeEnumType, WithdrawalSignatureType,
} from '../entities/model.entity';
import { object, string, array, number, nativeEnum, any, boolean, discriminatedUnion, literal, enum as zodEnum } from 'zod';
import { SUPPORTED_CONFIDENTIALITY_LEVELS } from '../services/near-intents.service';
// Basically I should create another schema with ZOD to validate each invoice, but it will be pain for me to learn ZOD

export const invoiceSchema = object({
  body: object({
    id: string({}),
  }),
});

export const bulkUpdateInvoiceSchema = object({
  body: object({
    invoiceIds: array(string()),
  }),
});

export const updateInvoicesAccountIdSchema = object({
  body: object({
    invoiceIds: array(string()),
    accountId: string({}).max(80, 'Account is too long'),
  }),
});

export const reviewInvoiceSchema = object({
  body: object({
    invoiceIds: array(string()),
    status: nativeEnum(InvoiceReviewStatus),
    comment: string().optional(),
  }),
});

export const createInvoiceSchema = object({
  body: object({
    invoices: array(
      object({
        receiver: object({
          id: string().max(80, 'Receiver is too long'),
        }),
        sender: object({
          id: string().max(80, 'Sender is too long'),
        }),
        tokens: any().optional(),
        comment: string().optional(),
        status: nativeEnum(InvoiceStatus),
        payment_method: nativeEnum(InvoicePaymentMethodEnumType).optional(),
        token: nativeEnum(WalletAccountBalanceToken).optional(),
        total_amount: any(),
      })
        .superRefine((invoice, ctx) => {
          if (invoice.payment_method !== InvoicePaymentMethodEnumType.NEAR_INTENTS) {
            return;
          }

          // A NEAR Intents invoice names no chain: the customer pays any asset on any chain and
          // the contractor withdraws in whatever they pick, so the only thing fixed up front is
          // what is owed. USD_NEAR is the existing token for "denominated in USD, no settlement
          // asset agreed" - see isFiatCurrencyToken. Any chain-bound token here would be a lie
          // about which rail settles it, and getProtocolByToken would then route the invoice
          // down the escrow path.
          if (invoice.token !== WalletAccountBalanceToken.USD_NEAR) {
            ctx.addIssue({
              code: 'custom',
              path: ['token'],
              message: 'A NEAR Intents invoice must be denominated in USD',
            });
          }
        })),
  }),
});

export const updateInvoiceSchema = object({
  body: object({
    invoice_id: number().optional(),
    id: string().optional(),
    tokens: any().optional(),
    comment: string().optional(),
    status: nativeEnum(InvoiceStatus).optional(),
    custom_invoice_id: string().regex(/^[0-9a-zA-Z-]{0,64}$/g).nullable().optional(),
    total_amount: any().optional(),
  }),
});

export const updateInvoicesReadyToPaySchema = object({
  body: object({
    invoiceIds: array(string()),
    transactionDetails: array(object({
      hash: string(),
      account: string(),
      contract: nativeEnum(ContractEnumType),
      operation: nativeEnum(OperationEnumType),
      protocol: nativeEnum(ProtocolEnumType),
      wallet: nativeEnum(WalletEnumType),
      token: nativeEnum(WalletAccountBalanceToken),
      amount: number(),
      fee: number(),
      gasUsed: any().optional(),
      gasPrice: any().optional(),
    })).optional(),
    tokenPrice: number(),
  }),
});

export const getInvoiceByIdSchema = object({
  params: object({
    id: string(),
  }),
});

export const filterInvoicesSchema = object({
  body: object({
    sortBy: string().optional(),
    direction: string().optional(),
    page: any().optional(),
    dateRange: any().optional(),
    searchInput: string().optional(),
    userId: string().optional(),
    account: string().optional(),
  }),
});

export const updateInvoiceWithdrawalSchema = object({
  body: object({
    invoiceId: string(),
  }),
});

export const searchTagSchema = object({
  body: object({
    search: string(),
  }),
});

export const createTagSchema = object({
  body: object({
    title: string(),
    invoiceId: string(),
  }),
});

export const updateTagSchema = object({
  body: object({
    id: string(),
    invoiceId: string(),
  }),
});

export const deleteTagSchema = object({
  body: object({
    id: string(),
    invoiceId: string(),
  }),
});

export const documentSchema = object({
  body: object({
    id: string(),
    invoiceId: string(),
  }),
});

// A 1Click asset id - "nep141:eth-0xdac1....omft.near", or the newer "1cs_v1:sol:..." scheme
// their /tokens list serves for Solana/Starknet/Aptos assets. Validated for shape only, the
// quote endpoint is the authority on whether the asset is actually supported. Addresses
// differ per chain, so only length is checked; 1Click validates them against the chain.
const oneClickAssetId = string().regex(/^(?:nep\d+|1cs_v\d+):[\x21-\x7e]{1,200}$/, 'Not a 1Click asset id');
const chainAddress = string().min(1).max(120);
// In basis points; the config default applies when absent.
const slippageOverride = number().int().min(1).max(5000).optional();
// The 1Click confidentiality levels we ship today; the config default applies when absent.
const confidentialityOverride = zodEnum(SUPPORTED_CONFIDENTIALITY_LEVELS).optional();

// One quote schema for every intent purpose, discriminated by an explicit `type`: a
// PAYMENT body names its invoices, a USER_SWAP body names both assets (amount as an
// integer string in the origin asset's units).
export const intentsQuoteSchema = object({
  body: discriminatedUnion('type', [
    object({
      type: literal(NearIntentPurposeEnumType.PAYMENT),
      // Explicit ids from the payer - never an inferred "everything ready" set. One deposit
      // settles them all; bounded so a single deposit stays reviewable.
      ids: array(string().min(1)).min(1).max(100),
      originAsset: oneClickAssetId,
      refundTo: chainAddress,
      dry: boolean().optional(),
      slippageTolerance: slippageOverride,
      confidentiality: confidentialityOverride,
    }).strict(),
    object({
      type: literal(NearIntentPurposeEnumType.WITHDRAWAL),
      id: string().min(1),
      destinationAsset: oneClickAssetId,
      recipient: chainAddress,
      dry: boolean().optional(),
      slippageTolerance: slippageOverride,
      confidentiality: confidentialityOverride,
      // Present together on a committed, signed withdrawal; a contractor with no signable
      // wallet commits without them and the controller decides. signatureType selects the
      // scheme (EVM EIP-712 / NEAR NEP-413 / TRON TronLink); publicKey + nonce are NEAR-only.
      deadline: number().int().optional(),
      signatureType: nativeEnum(WithdrawalSignatureType).optional(),
      signature: string().min(1).optional(),
      publicKey: string().min(1).optional(),
      nonce: string().min(1).optional(),
    }).strict(),
    object({
      // Invoice cancellation: the sender refunds the treasury-held funds to themselves. Same
      // shape as a withdrawal - the body decides the payout asset/chain, and the sender signs it.
      type: literal(NearIntentPurposeEnumType.REFUND),
      id: string().min(1),
      destinationAsset: oneClickAssetId,
      recipient: chainAddress,
      dry: boolean().optional(),
      slippageTolerance: slippageOverride,
      confidentiality: confidentialityOverride,
      deadline: number().int().optional(),
      signature: string().regex(/^0x[0-9a-fA-F]{130}$/, 'Not an EVM signature').optional(),
    }).strict(),
    object({
      type: literal(NearIntentPurposeEnumType.USER_SWAP),
      originAsset: oneClickAssetId,
      destinationAsset: oneClickAssetId,
      amount: string().regex(/^\d{1,40}$/, 'Not an integer amount in asset units'),
      refundTo: chainAddress,
      recipient: chainAddress,
      dry: boolean().optional(),
      slippageTolerance: slippageOverride,
      confidentiality: confidentialityOverride,
    }).strict(),
  ]),
});

export const intentsStatusSchema = object({
  body: object({
    // The exact deposit address whose attempt is being tracked - the FE received it with the
    // committed quote, and it scopes to the requesting user's own intent.
    depositAddress: chainAddress,
  }),
});

export const intentsDepositSchema = object({
  body: object({
    depositAddress: chainAddress,
    // Tx hash formats differ per chain (0x-hex on EVM, base58 elsewhere) - shape-checked only.
    txHash: string().min(1).max(200),
  }),
});
