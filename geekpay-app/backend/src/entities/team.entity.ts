import Transaction from './transaction.entity';
import { Entity, Column, OneToMany, ManyToOne, ManyToMany, JoinTable } from 'typeorm';
import Model, {
  ContractFeePercentEnumType,
  ContractTypeEnumType,
  PromoCampaignEnumType,
  SubscriptionEnumType,
} from './model.entity';
import Invoice from './invoice.entity';
import User from './user.entity';
import TeamRole from './team-role.entity';
import Tag from './tag.entity';
import TeamSubscriptionChangelog from './team-subscription-changelog.entity';
import Document from './document.entity';

@Entity('teams')
export default class Team extends Model {
  @Column()
  name: string;

  @Column()
  address: string;

  @Column()
  representative: string;

  @Column({
    type: 'character varying',
    nullable: true,
  })
  logo: null | string;

  @Column({ type: 'numeric', default: 0 })
  approvalsRequired: number;

  @Column({ type: 'numeric', default: 0 })
  approvalThreshold: number;

  @Column({
    type: 'enum',
    enum: SubscriptionEnumType,
    default: SubscriptionEnumType.ESCROW,
  })
  subscription: SubscriptionEnumType;

  @Column({
    type: 'enum',
    enum: PromoCampaignEnumType,
    default: PromoCampaignEnumType.NO_CAMPAIGN,
  })
  campaign: PromoCampaignEnumType;

  @Column({
    type: 'enum',
    enum: ContractTypeEnumType,
    default: ContractTypeEnumType.STANDARD,
  })
  contract_type: ContractTypeEnumType;

  @Column({
    type: 'enum',
    enum: ContractFeePercentEnumType,
    default: ContractFeePercentEnumType.ZERO,
  })
  contract_fee_percent: ContractFeePercentEnumType;

  @ManyToOne(
    () => User,
    user => user.team,
    { onDelete: 'CASCADE', nullable: false },
  )
  owner: User;

  @OneToMany(
    () => TeamRole,
    roles => roles.team,
    {
      cascade: true,
    },
  )
  roles?: TeamRole[];

  @OneToMany(
    () => TeamSubscriptionChangelog,
    tsc => tsc.team,
    {
      cascade: true,
    },
  )
  subscriptionChangelogs?: TeamSubscriptionChangelog[];

  @OneToMany(
    () => Invoice,
    invoice => invoice.team,
    {
      cascade: true,
    },
  )
  invoices?: Invoice[];

  @ManyToMany(
    () => User,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'user_teams',
    joinColumn: {
      name: 'teamId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'userId',
      referencedColumnName: 'id',
    },
  })
  users?: User[];

  @OneToMany(
    () => Transaction,
    transaction => transaction.team,
    {
      cascade: true,
      onDelete: 'CASCADE',
    },
  )
  transactions?: Transaction[];

  @OneToMany(
    () => Tag,
    tag => tag.team,
    {
      cascade: true,
    },
  )
  tags?: Tag[];

  @OneToMany(() => Document, document => document.team)
  documents?: Document[];

  toJSON(): Record<any, any> {
    return {
      ...this,
      created_at: undefined,
      updated_at: undefined,
      approvalThreshold: Number(this.approvalThreshold),
      approvalsRequired: Number(this.approvalsRequired),
      owner: this.owner ? {
        id: this.owner.id,
        email: this.owner.email,
        name: this.owner.name,
        surname: this.owner.surname,
      } : undefined,
    };
  }
}
