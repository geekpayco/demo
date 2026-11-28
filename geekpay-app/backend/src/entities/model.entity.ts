import {
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
  BaseEntity,
} from 'typeorm';

export enum InvoiceStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  READY_TO_PAY = 'readyToPay',
  PAID = 'paid',
  IN_REVIEW = 'inReview',
  CLOSED = 'closed',
  REFUND = 'void',
}

export enum InvoiceReviewStatus {
  APPROVED = 'approved',
  REJECTED = 'rejected',
  AWAITING = 'awaiting',
}

export enum InvoiceChangelogType {
  CREATED = 'created',
  UPDATED = 'updated',
  REVIEWED = 'reviewed',
  COMMENTED = 'commented',
}

export enum TeamSubscriptionChangelogType {
  UPDATED = 'updated',
}

export enum RoleEnumType {
  COMPANY = 'company',
  CONTRACTOR = 'contractor',
}

export enum ProtocolEnumType {
  NEAR = 'near',
  ETH = 'eth',
  TRON = 'tron',
  BSC = 'bsc',
  POLYGON = 'polygon',
}

export enum SubscriptionEnumType {
  ESCROW = 'escrow', // @todo implement
  DIRECT = 'direct', // @todo deprecate or remove
  SOLO = 'solo',
  TEAM = 'team',
}

export enum PromoCampaignEnumType {
  NO_CAMPAIGN = '',
  UnicornUSF2023 = 'UnicornUSF2023',
}

export enum SubscriptionItemEnumType {
  MEMBERS = 'members',
  APPROVALS = 'approvals',
  BATCH_PAYMENT = 'batch',
  SMART_CONTRACT = 'contract',
}

export enum OperationEnumType {
  PAYMENT = 'payment',
  WITHDRAWAL = 'withdrawal',
  REFUND = 'void',
}

export enum ContractTypeEnumType {
  STANDARD = 'standard',
  ESCROW = 'escrow',
}

export enum ContractFeePercentEnumType {
  ONE_TENTH = 0.1,
  ONE = 1,
  ZERO = '0',
}

// How an invoice gets paid. SMART_CONTRACT is the original flow: the issuer fixes a chain and
// token up front, the customer pays that exact asset into the per-chain escrow contract.
// NEAR_INTENTS fixes nothing - the customer pays any supported asset on any chain and the
// contractor withdraws in whatever they choose, so the invoice carries no chain at creation.
export enum InvoicePaymentMethodEnumType {
  SMART_CONTRACT = 'smart_contract',
  NEAR_INTENTS = 'near_intents',
}

// Lifecycle of a 1Click intent, as reported by GET /v0/status - the seven values documented at
// docs.near-intents.org (api-reference/oneclick/check-swap-execution-status). A status this
// list does not know is stored as UNKNOWN (with the raw value logged) rather than failing the
// write and stalling the invoice at its previous state.
export enum NearIntentStatusEnumType {
  PENDING_DEPOSIT = 'PENDING_DEPOSIT',
  KNOWN_DEPOSIT_TX = 'KNOWN_DEPOSIT_TX',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  INCOMPLETE_DEPOSIT = 'INCOMPLETE_DEPOSIT',
  REFUNDED = 'REFUNDED',
  FAILED = 'FAILED',
  UNKNOWN = 'UNKNOWN',
  // Not a 1Click status: set by the indexer for a quote that expired without a deposit, so a
  // stuck intent reaches a terminal state instead of sitting PENDING_DEPOSIT forever.
  ABANDONED = 'ABANDONED',
}

// What a NearIntent exists for - drives what happens when its status syncs: a PAYMENT
// reaching SUCCESS flips its linked invoices to paid, a WITHDRAWAL or REFUND reaching
// SUCCESS settles its invoice.
export enum NearIntentPurposeEnumType {
  // One deposit paying one or more invoices - the linked invoices (and each one's share of
  // the total) live in near_intent_payment_invoices.
  PAYMENT = 'PAYMENT',
  WITHDRAWAL = 'WITHDRAWAL',
  USER_SWAP = 'USER_SWAP',
  // Invoice cancellation: the customer pays the treasury-held funds back to themselves, before
  // the contractor withdraws. Same treasury payout as a WITHDRAWAL, authorized by the sender.
  REFUND = 'REFUND',
}

// How a withdrawal is authorized - the wallet scheme that signed it. EVM is EIP-712, NEAR is
// NEP-413, TRON is TronLink. The request carries this explicitly so the backend never guesses
// the scheme from the signature's shape.
export enum WithdrawalSignatureType {
  EVM = 'EVM',
  NEAR = 'NEAR',
  TRON = 'TRON',
}

export enum ContractEnumType {
  NEAR = 'v0.geekpay.near',
  NEAR_TEST = 'geekpayv0.testnet',
  ETH_TEST = '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8',
  ETH_TEST_ONE_PERCENT = '0xf9Db4333663F31ea2EA78c0E748622862d8969A0',
  ETH_TEST_ZERO_PERCENT = '0x06f37931bc7F7181f046d29E824c45693ba41BDf',
  ETH_OLD = '0x0745eCc62af42fE0E292060A6fb06F489CC4285f',
  ETH = '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914',
  ETH_ONE_PERCENT = '0x248a45D02c3bdC794Eb7160a68a853387500acC1',
  ETH_ZERO_PERCENT = '0xCBaA381FFd8767d19E01E083cE47DdACeF9d1600',
  TRON_TEST = 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7',
  TRON_TEST_2 = 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg',
  TRON_TEST_3 = 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD',
  TRON_TEST_4 = 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp',
  TRON_TEST_5 = 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC',
  TRON_TEST_ONE_PERCENT = 'TPTFo2tv9Cx6D9DQDokhKV1PMbJ57hQxft',
  TRON_TEST_ZERO_PERCENT = 'TMkW2vbtJPT8od6BqGoyCK8mHqrKJ4E5J1',
  TRON = 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN',
  TRON_2 = 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP',
  TRON_3 = 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv',
  TRON_4 = 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8',
  TRON_ONE_PERCENT = 'TDowegpxKcVgpRu4TiMjc77FGVtCJKvQ31',
  TRON_ZERO_PERCENT = 'TDQXvgEiwEEEFpTsKMRChoeBo5kaqG2xt5',
  BSC = '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a',
  BSC_2 = '0xc6F4BE6a3F989A5353bC73FDc8F14431A49d0fd7',
  BSC_ONE_PERCENT = '0xc181971b8706eab930a66f08d5622baba004d603',
  BSC_ZERO_PERCENT = '0xeF6d466dAa2E1C33069718F3f09FcaFe01F9804B',
  BSC_TEST_ONE_PERCENT = '0xaDf69A162237eEdf941c65d53ee8D851dFE35a2e',
  BSC_TEST_ZERO_PERCENT = '0xf982b3DCb654949C503Fd7C8b0af6Fccd13d2eaD',
  POLYGON = '0x9E5853e915Fb4E9987D228AaA129ed512345E447',
  POLYGON_TEST_ONE_PERCENT = '0x302B115ed05020B0256274525d6F2cca825CC3eF',
  POLYGON_TEST_ZERO_PERCENT = '0x5b4b68A05d536322dA070e7523d96790fBaeaC11',
  POLYGON_ONE_PERCENT = '0xa6Aa25A2715A902Bce9157601aCfBfaf56752e8F',
  POLYGON_ZERO_PERCENT = '0xa7dda978bf560Dfc7c0E56c516AF5024d285848B',
}

export enum WalletEnumType {
  UNKNOWN_WALLET = 'Unknown Wallet',
  NEAR_WALLET = 'Near Wallet',
  SENDER_WALLET = 'Sender Wallet',
  LEDGER_WALLET = 'Ledger Wallet',
  METAMASK_WALLET = 'MetaMask Wallet',
  TRONLINK_WALLET = 'TronLink Wallet',
  BINANCE_WALLET = 'Binance Wallet',
}

export enum WalletAccountBalanceToken {
  NEAR_USDTT = 'usdt.tether-token.near',
  NEAR_USDTT_TESTNET = 'usdtt.fakes.testnet',
  NEAR_USDT = 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near',
  NEAR_USDT_TESTNET = 'usdt.fakes.testnet',
  NEAR_USDC = 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near',
  NEAR_USDC_TESTNET = 'usdc.fakes.testnet',
  WRAP_NEAR_TESTNET = 'wrap.testnet',
  WRAP_NEAR = 'wrap.near',
  NEAR = 'near.near',
  USD_NEAR = 'usd-near',
  ETH_SEPOLIA = '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD',
  ETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  ETH_USDC_SEPOLIA = '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f',
  ETH_USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  ETH_USDT_SEPOLIA = '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d',
  ETH_USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7',
  ETH_BUSD_SEPOLIA = '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565',
  ETH_BUSD = '0x4Fabb145d64652a948d72533023f6E7A623C7C53',
  ETH_GUSD_SEPOLIA = '0x66e282ae3bf2c46690989F70dB6615ff5Ed2A367',
  ETH_GUSD = '0x056fd409e1d7a124bd7017459dfea2f387b6d5cd',
  TRON_NILE = 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J',
  TRON = 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR',
  TRON_USDT_NILE = 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ',
  TRON_USDT_NILE_2 = 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj',
  TRON_USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  BSC_USDT = '0x55d398326f99059fF775485246999027B3197955',
  BSC_USDT_TESTNET = '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd',
  BSC_USDC = '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
  BSC_USDC_TESTNET = '0x64544969ed7EBf5f083679233325356EbE738930',
  BSC_BUSD = '0xe9e7cea3dedca5984780bafc599bd69add087d56',
  BSC_BUSD_TESTNET = '0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee',
  POLYGON_USDT = '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
  POLYGON_USDT_TESTNET = '0x3813e82e6f7098b9583FC0F33a962D02018B6803',
  POLYGON_USDC = '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
  POLYGON_USDC_TESTNET = '0xE097d6B3100777DC31B34dC2c58fB524C2e76921',
  POLYGON_BUSD = '0xdAb529f40E671A1D4bF91361c21bf9f0C9712ab7',
  POLYGON_BUSD_TESTNET = '0x74960A82548E5DB184265A35D3Bc822b353D10D9',
}

export enum TeamRoleEnumType {
  TEAM_CONTRACTOR = 'contractor',
  TEAM_OWNER = 'owner',
  TEAM_ADMIN = 'admin',
  TEAM_APPROVER = 'approver',
  TEAM_MEMBER = 'member',
}

export enum WalletTransactionRoleEnumType {
  WALLET_TRANSACTION_ROLE_BOTH = 'both',
  WALLET_TRANSACTION_ROLE_SENDER = 'send',
  WALLET_TRANSACTION_ROLE_RECEIVER = 'receive',
}

export default abstract class Model extends BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
