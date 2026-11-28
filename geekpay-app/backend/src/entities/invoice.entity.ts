import {
  Entity, Column, ManyToOne,
  ManyToMany, JoinTable, OneToMany,
} from 'typeorm';
import Model, {
  ContractEnumType,
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  WalletAccountBalanceToken,
} from './model.entity';
import User from './user.entity';
import Transaction from './transaction.entity';
import Team from './team.entity';
import Tag from './tag.entity';
import InvoiceReview from './invoice-review.entity';
import InvoiceChangelog from './invoice-changelog.entity';
import Document from './document.entity';

@Entity('invoices')
export default class Invoice extends Model {
  @Column({
    type: 'enum',
    enum: InvoiceStatus,
  })
  status: InvoiceStatus;

  @Column({
    type: 'enum',
    enum: WalletAccountBalanceToken,
    default: WalletAccountBalanceToken.NEAR_USDT,
  })
  token: WalletAccountBalanceToken;

  @Column({
    type: 'enum',
    enum: InvoicePaymentMethodEnumType,
    default: InvoicePaymentMethodEnumType.SMART_CONTRACT,
  })
  payment_method: InvoicePaymentMethodEnumType;

  @Column({ type: 'json', default: {} })
  tokens: JSON;

  @Column()
  comment?: string;

  @Column()
  invoice_id: number;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  custom_invoice_id: null | string;

  @Column({ type: 'numeric', default: 0 })
  total_amount: number;

  @Column({ type: 'numeric', default: 0 })
  token_price: number;

  @Column({ default: false })
  created_on_blockchain: boolean;

  @Column({ default: false })
  is_approved_to_withdraw: boolean;

  @Column({ default: false })
  archived_for_team: boolean;

  @Column({ default: false })
  archived_for_receiver: boolean;

  @Column({ default: '' })
  author: string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  sender_account_id: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  receiver_account_id: null | string;

  @Column({
    type: 'enum',
    enum: ContractEnumType,
    nullable: true,
  })
  contract: ContractEnumType;

  @ManyToOne(
    () => User,
      user => user.receivedInvoices,
    { onDelete: 'CASCADE' },
  )
  receiver: User;

  @ManyToOne(
    () => User,
    user => user.sentInvoices,
    { onDelete: 'CASCADE' },
  )
  sender: User;

  @ManyToOne(
    () => Team,
    team => team.invoices,
    { onDelete: 'CASCADE', nullable: true },
  )
  team: Team;

  @ManyToMany(
    () => Transaction,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'transaction_invoices',
    joinColumn: {
      name: 'invoiceId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'transactionId',
      referencedColumnName: 'id',
    },
  })
  transactions?: Transaction[];

  @ManyToMany(
    () => Tag,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'invoice_tags',
    joinColumn: {
      name: 'invoiceId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'tagId',
      referencedColumnName: 'id',
    },
  })
  tags?: Tag[];

  @OneToMany(() => Document, invoiceDocument => invoiceDocument.invoice)
  documents?: Document[];

  @OneToMany(() => InvoiceReview, invoiceReviews => invoiceReviews.invoice)
  invoiceReviews?: Invoice[];

  @OneToMany(() => InvoiceChangelog, invoiceChangelog => invoiceChangelog.invoice)
  invoiceChangelogs?: InvoiceChangelog[];

  toJSON() {
    return {
      ...this,
      total_amount: Number(this.total_amount),
      token_price: Number(this.token_price),
    };
  }
}
