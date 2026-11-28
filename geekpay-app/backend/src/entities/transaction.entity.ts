import Team from './team.entity';
import User from './user.entity';
import Model, {
  ProtocolEnumType,
  OperationEnumType,
  ContractEnumType,
  WalletEnumType,
  WalletAccountBalanceToken,
} from './model.entity';
import Invoice from './invoice.entity';
import Contract from './contract.entity';
import { Entity, Column, ManyToOne, ManyToMany, JoinTable } from 'typeorm';

@Entity('transactions')
export default class Transaction extends Model {
  @Column()
  hash: string;

  @Column()
  account: string;

  @Column({
    type: 'enum',
    enum: ProtocolEnumType,
  })
  protocol: ProtocolEnumType;

  @Column({
    type: 'enum',
    enum: OperationEnumType,
  })
  operation: OperationEnumType;

  @Column({
    type: 'enum',
    enum: ContractEnumType,
  })
  contract: ContractEnumType;

  @Column({
    type: 'enum',
    enum: WalletEnumType,
    default: WalletEnumType.NEAR_WALLET,
  })
  wallet: WalletEnumType;

  @Column({
    type: 'enum',
    enum: WalletAccountBalanceToken,
    default: WalletAccountBalanceToken.NEAR_USDT,
  })
  token: WalletAccountBalanceToken;

  @Column({ type: 'numeric', default: 0 })
  amount: number;

  @Column({ type: 'numeric', default: 0 })
  token_price: number;

  @Column({ type: 'numeric', default: 0 })
  gasUsed: number;

  @Column({ type: 'numeric', default: 0 })
  gasPrice: number;

  @Column({ type: 'numeric', default: 0 })
  fee: number;

  @ManyToMany(
    () => Invoice,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'transaction_invoices',
    joinColumn: {
      name: 'transactionId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'invoiceId',
      referencedColumnName: 'id',
    },
  })
  invoices?: Invoice[];

  @ManyToOne(
    () => User,
    user => user.transactions,
    {
      onDelete: 'CASCADE',
      nullable: true,
    },
  )
  user: User;

  @ManyToOne(
    () => Team,
    team => team.transactions,
    { onDelete: 'SET NULL', nullable: true },
  )
  team: Team;

  @ManyToOne(
    () => Contract,
    contract => contract.transactions,
    { onDelete: 'SET NULL', nullable: true },
  )
  contracts: Contract | null;
}
