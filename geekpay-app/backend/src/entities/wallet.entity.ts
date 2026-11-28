import Model, {
  ProtocolEnumType,
  WalletAccountBalanceToken,
  WalletEnumType,
  WalletTransactionRoleEnumType,
} from './model.entity';
import { Entity, Column, ManyToOne } from 'typeorm';
import User from './user.entity';

@Entity('wallets')
export default class Wallet extends Model {
  @Column()
  name?: string;

  @Column()
  account: string;

  @Column({
    type: 'enum',
    enum: ProtocolEnumType,
  })
  protocol: ProtocolEnumType;

  @Column({
    type: 'boolean',
    default: true,
  })
  isActive: boolean;

  @Column({
    type: 'enum',
    enum: WalletTransactionRoleEnumType,
    default: WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH,
  })
  transactionRole: WalletTransactionRoleEnumType;

  @Column({
    type: 'enum',
    enum: WalletEnumType,
    default: WalletEnumType.NEAR_WALLET,
  })
  type: WalletEnumType;

  @ManyToOne(
    () => User,
    user => user.wallets,
    {
      onDelete: 'CASCADE',
    },
  )
  user: User;

  toJSON() {
    return {
      id: this.id,
      accountId: this.account,
      protocol: this.protocol,
      name: this.name,
      wallet: this.type,
      active: this.isActive,
      type: this.transactionRole,
      created: this.created_at,
      updated: this.updated_at,
    };
  }
}
