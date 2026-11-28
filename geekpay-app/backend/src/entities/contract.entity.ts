import Model, {
  ProtocolEnumType,
  ContractEnumType,
  ContractTypeEnumType,
  ContractFeePercentEnumType,
} from './model.entity';
import { Entity, Column, OneToMany } from 'typeorm';
import Transaction from './transaction.entity';

@Entity('contracts')
export default class Contract extends Model {
  @Column({
    type: 'enum',
    enum: ProtocolEnumType,
  })
  protocol: ProtocolEnumType;

  @Column({
    type: 'enum',
    enum: ContractEnumType,
  })
  address: ContractEnumType;

  @Column({
    type: 'enum',
    enum: ContractTypeEnumType,
    default: ContractTypeEnumType.STANDARD,
  })
  type: ContractTypeEnumType;

  @Column({
    type: 'enum',
    enum: ContractFeePercentEnumType,
    default: ContractFeePercentEnumType.ZERO,
  })
  fee_percent: ContractFeePercentEnumType;

  @OneToMany(
    () => Transaction,
    transaction => transaction.contracts,
    {
      cascade: false,
      onDelete: 'NO ACTION',
    },
  )
  transactions?: Transaction[];
}
