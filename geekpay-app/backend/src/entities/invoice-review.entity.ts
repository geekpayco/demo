import {
  Entity, Column, ManyToOne,
} from 'typeorm';
import Model, { InvoiceReviewStatus } from './model.entity';
import User from './user.entity';
import Invoice from './invoice.entity';

@Entity('invoice_reviews')
export default class InvoiceReview extends Model {
  @Column({
    type: 'enum',
    enum: InvoiceReviewStatus,
    default: InvoiceReviewStatus.AWAITING,
  })
  status: InvoiceReviewStatus;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  comment: string | null;

  @ManyToOne(
    () => User,
      user => user.reviewedInvoices,
    { onDelete: 'CASCADE' },
  )
  reviewer: User;

  @ManyToOne(
    () => Invoice,
      invoice => invoice.invoiceReviews,
    { onDelete: 'CASCADE' },
  )
  invoice: Invoice;

  toJSON() {
    return {
      ...this,
      id: undefined,
      created_at: undefined,
      updated_at: undefined,
    };
  }
}
