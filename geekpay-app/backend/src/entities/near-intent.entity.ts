import {
  Entity, Column, Index, JoinColumn, ManyToOne, OneToMany,
} from 'typeorm';
import Model, { NearIntentPurposeEnumType, NearIntentStatusEnumType } from './model.entity';
import Invoice from './invoice.entity';
import NearIntentPaymentInvoice from './near-intent-payment-invoice.entity';
import User from './user.entity';

// The partial-unique index guaranteeing at most one in-flight treasury payout per invoice.
// Named once here so the controller can recognise its violation (23505) without re-typing it.
export const ACTIVE_TREASURY_PAYOUT_INDEX = 'uq_near_intents_open_treasury_payout';

// One row per quote the customer committed to (dry quotes are never persisted). The deposit
// address is the natural key on the 1Click side: their status API is keyed by it, and each
// quote reserves a fresh address. An invoice can accumulate several rows across attempts, but
// at most one live one: a commit is blocked while an unexpired payment attempt covers the
// invoice (findActivePaymentIntent), and a payer who abandons a quote re-quotes once its
// deadline lapses; only a row reaching SUCCESS marks the invoice paid.
// At most one treasury payout in flight per invoice. Withdrawal and refund are mutually
// exclusive outcomes of a paid invoice, so one partial-unique index across both purposes is the
// race-proof backstop: it blocks a second attempt of either kind, and a withdrawal started while
// a refund is mid-flight (or the reverse). UNKNOWN and INCOMPLETE_DEPOSIT hold the gate too -
// once the treasury transfer is out, a status this code cannot classify is no proof the money
// is back. Retries are legal only once the previous attempt reached a terminal status (SUCCESS
// settles the invoice, REFUNDED/FAILED/ABANDONED free it up).
@Index(ACTIVE_TREASURY_PAYOUT_INDEX, ['withdrawalInvoice'], {
  unique: true,
  where: `purpose IN ('WITHDRAWAL', 'REFUND') AND status IN ('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING', 'UNKNOWN', 'INCOMPLETE_DEPOSIT')`,
})
@Entity('near_intents')
export default class NearIntent extends Model {
  @Column()
  deposit_address: string;

  @Column()
  origin_asset: string;

  @Column()
  destination_asset: string;

  // Asset amounts are decimal strings in the asset's own units (6-18 decimals), which overflow
  // a JS number - never parse these into one.
  @Column()
  amount_in: string;

  // Postgres numeric comes back from TypeORM as a string.
  @Column({ type: 'numeric', nullable: true })
  amount_in_usd: string | null;

  @Column()
  amount_out: string;

  @Column({
    type: 'enum',
    enum: NearIntentStatusEnumType,
    default: NearIntentStatusEnumType.PENDING_DEPOSIT,
  })
  status: NearIntentStatusEnumType;

  @Column({
    type: 'enum',
    enum: NearIntentPurposeEnumType,
    default: NearIntentPurposeEnumType.PAYMENT,
  })
  purpose: NearIntentPurposeEnumType;

  @Column({ type: 'timestamptz' })
  deadline: Date;

  // The full quote response, kept for audit - the columns above are the queryable projection.
  @Column({ type: 'jsonb', default: {} })
  quote: Record<string, unknown>;

  // The one invoice a WITHDRAWAL/REFUND pays out - the uq_near_intents_open_treasury_payout
  // index above guards on it. Null for a USER_SWAP (no invoice at all) and for a PAYMENT,
  // whose invoices live in paymentInvoices instead. The column keeps its original name - it
  // predates this table's split of payment and payout roles.
  @ManyToOne(
    () => Invoice,
    { onDelete: 'CASCADE', nullable: true },
  )
  @JoinColumn({ name: 'invoiceId' })
  withdrawalInvoice: Invoice | null;

  // The invoices a PAYMENT settles with its one deposit; each link carries that invoice's
  // share of the total. Populated only when the relation is loaded.
  @OneToMany(
    () => NearIntentPaymentInvoice,
    link => link.intent,
  )
  paymentInvoices?: NearIntentPaymentInvoice[];

  // The EIP-712 authorization a withdrawal was committed under - the proof the payout
  // destination was chosen by the wallet's owner, kept for audit.
  @Column({ type: 'varchar', nullable: true })
  withdrawal_signature: string | null;

  // The treasury transfer funding a payout, signed once and persisted BEFORE it is broadcast.
  // The nonce inside the signed bytes is fixed, so re-broadcasting them is at-most-once on
  // chain - retries after an ambiguous RPC error re-broadcast these exact bytes, never
  // re-sign. The hash is how the sweep asks the chain whether funds actually moved before it
  // dares release the single-payout gate. Null for payments and swaps (the payer deposits,
  // not the treasury) and for payouts that failed before signing.
  @Column({ type: 'varchar', nullable: true })
  treasury_tx_hash: string | null;

  @Column({ type: 'text', nullable: true })
  treasury_signed_tx: string | null;

  // Who requested the quote - every intents endpoint scopes its lookups by this. Nullable
  // only because the column arrived after the table.
  @ManyToOne(
    () => User,
    { onDelete: 'CASCADE', nullable: true },
  )
  user: User | null;
}
