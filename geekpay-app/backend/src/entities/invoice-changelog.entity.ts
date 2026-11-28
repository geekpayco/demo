import {
  Entity, Column, ManyToOne,
} from 'typeorm';
import Model, { InvoiceChangelogType, InvoiceReviewStatus, InvoiceStatus } from './model.entity';
import User from './user.entity';
import Invoice from './invoice.entity';

@Entity('invoice_changelog')
export default class InvoiceChangelog extends Model {
  @Column({
    type: 'enum',
    enum: InvoiceChangelogType,
  })
  type: InvoiceChangelogType;

  @Column({
    type: 'enum',
    enum: InvoiceStatus,
  })
  status: InvoiceStatus;

  @Column({
    type: 'enum',
    enum: InvoiceReviewStatus,
    default: null,
    nullable: true,
  })
  reviewStatus: InvoiceReviewStatus | null;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  comment: string | null;

  @ManyToOne(
    () => User,
      user => user.invoiceChangelogs,
    { onDelete: 'CASCADE' },
  )
  user: User;

  @ManyToOne(
    () => Invoice,
      invoice => invoice.invoiceChangelogs,
    { onDelete: 'CASCADE' },
  )
  invoice: Invoice;

  toJSON() {
    return {
      ...this,
      id: undefined,
      updated_at: undefined,
    };
  }
}
