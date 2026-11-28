import crypto from 'crypto';
import {
  Entity,
  Column,
  Index,
  BeforeInsert,
  OneToMany,
  CreateDateColumn,
  ManyToMany,
  JoinTable,
  ManyToOne,
} from 'typeorm';
import bcrypt from 'bcryptjs';
import Model, { PromoCampaignEnumType, ProtocolEnumType, RoleEnumType } from './model.entity';
import Invoice from './invoice.entity';
import Wallet from './wallet.entity';
import TeamRole from './team-role.entity';
import Transaction from './transaction.entity';
import Team from './team.entity';
import Tag from './tag.entity';
import InvoiceReview from './invoice-review.entity';
import InvoiceChangelog from './invoice-changelog.entity';
import TeamSubscriptionChangelog from './team-subscription-changelog.entity';
import Document from './document.entity';

@Entity('users')
export default class User extends Model {
  static createVerificationCode() {
    const verificationCode = crypto.randomBytes(32).toString('hex');

    const hashedVerificationCode = crypto
      .createHash('sha256')
      .update(verificationCode)
      .digest('hex');

    return { verificationCode, hashedVerificationCode };
  }

  @Column({
    type: 'character varying',
    nullable: true,
  })
  name: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  surname: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  account_id: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  google_id: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  linkedin_id: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  avatar: null | string;

  @Index('user_email_index')
  @Column({
    unique: true,
  })
  email: string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  password: null | string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  address: null | string;

  @Column({
    type: 'enum',
    enum: RoleEnumType,
  })
  role: RoleEnumType;

  @Column({
    type: 'enum',
    enum: PromoCampaignEnumType,
    default: PromoCampaignEnumType.NO_CAMPAIGN,
  })
  campaign: PromoCampaignEnumType;

  @Column({
    type: 'enum',
    enum: ProtocolEnumType,
    default: ProtocolEnumType.NEAR,
  })
  protocol: ProtocolEnumType;

  @Column({
    default: false,
  })
  verified: boolean;

  @Column({
    default: false,
  })
  is_welcome_discarded: boolean;

  @Column({
    default: false,
  })
  otp_enabled: boolean;

  @Column({
    default: false,
  })
  otp_verified: boolean;

  @Index('user_verificationCode_index')
  @Column({
    type: 'text',
    nullable: true,
  })
  verificationCode: null | string;

  @CreateDateColumn()
  verificationCodeExpires?: Date;

  @Column({
    nullable: true,
  })
  otp_ascii?: string;

  @Column({
    nullable: true,
  })
  otp_hex?: string;

  @Column({
    nullable: true,
  })
  otp_base32?: string;

  @Column({
    nullable: true,
  })
  otp_auth_url?: string;

  @ManyToMany(
    () => User,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'user_relations',
    joinColumn: {
      name: 'inviterId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'inviteeId',
      referencedColumnName: 'id',
    },
  })
  users?: User[];

  @ManyToMany(
    () => Team,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'user_teams',
    joinColumn: {
      name: 'userId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'teamId',
      referencedColumnName: 'id',
    },
  })
  teams?: Team[];

  @OneToMany(() => Invoice, invoice => invoice.receiver)
  receivedInvoices?: Invoice[];

  @OneToMany(() => Invoice, invoice => invoice.sender)
  sentInvoices?: Invoice[];

  @OneToMany(() => InvoiceReview, invoiceReviewer => invoiceReviewer.reviewer)
  reviewedInvoices?: Invoice[];

  @OneToMany(() => Document, document => document.owner)
  ownDocuments?: Document[];

  @OneToMany(() => Document, document => document.user)
  documents?: Document[];

  @OneToMany(() => InvoiceChangelog, invoiceChangelog => invoiceChangelog.user)
  invoiceChangelogs?: InvoiceChangelog[];

  @OneToMany(
    () => Wallet,
    wallet => wallet.user,
    {
      cascade: true,
    },
  )
  wallets?: Wallet[];

  @OneToMany(
    () => Tag,
    tag => tag.user,
    {
      cascade: true,
    },
  )
  tags?: Tag[];

  @OneToMany(
    () => TeamRole,
    teamRoles => teamRoles.user,
    {
      cascade: true,
    },
  )
  teamRoles?: TeamRole[];

  @OneToMany(
    () => TeamSubscriptionChangelog,
    tsc => tsc.team,
    {
      cascade: true,
    },
  )
  teamSubscriptionChangelogs?: TeamSubscriptionChangelog[];

  @OneToMany(
    () => Transaction,
    transaction => transaction.user,
    {
      cascade: true,
      onDelete: 'CASCADE',
    },
  )
  transactions?: Transaction[];

  @ManyToOne(
    () => Team,
    team => team.users,
    { onDelete: 'SET NULL', nullable: true },
  )
  team?: Team;

  @BeforeInsert()
  async hashPassword() {
    if (this.password) {
      this.password = await bcrypt.hash(this.password, 12);
    }
  }

  toJSON(): Record<any, any> {
    return {
      ...this,
      name: this.name ?? '',
      surname: this.surname ?? '',
      invoices: undefined,
      receivedInvoices: undefined,
      sentInvoices: undefined,
      reviewedInvoices: undefined,
      balances: undefined,
      password: undefined,
      verificationCode: undefined,
      otp_base32: undefined,
      otp_hex: undefined,
      otp_ascii: undefined,
      otp_auth_url: undefined,
      verified: undefined,
      google_id: undefined,
      linkedin_id: undefined,
      verificationCodeExpires: undefined,
    };
  }
}
