import { Entity, Column, Index, ManyToOne } from 'typeorm';
import Model from './model.entity';
import NearIntent from './near-intent.entity';
import Invoice from './invoice.entity';

// One row per invoice a PAYMENT intent settles - a single payment writes one, a bulk payment
// one per invoice. Each row records that invoice's share of the deposited total, snapshotted
// at quote time, so editing an invoice afterwards cannot change what this deposit paid for -
// the status endpoint serves these amounts back to the deposit screen.
@Index('uq_near_intent_payment_invoices_intent_invoice', ['intent', 'invoice'], { unique: true })
@Entity('near_intent_payment_invoices')
export default class NearIntentPaymentInvoice extends Model {
  @ManyToOne(
    () => NearIntent,
    intent => intent.paymentInvoices,
    { onDelete: 'CASCADE', nullable: false },
  )
  intent: NearIntent;

  @ManyToOne(
    () => Invoice,
    { onDelete: 'CASCADE', nullable: false },
  )
  invoice: Invoice;

  // The invoice's share of the payment in USD. Postgres numeric comes back from TypeORM as a
  // string.
  @Column({ type: 'numeric' })
  amount: string;
}
