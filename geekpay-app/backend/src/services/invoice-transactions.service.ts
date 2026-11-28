import { AppDataSource } from '../utils/data-source';
import Transaction from '../entities/transaction.entity';
import type User from '../entities/user.entity';

import type Invoice from '../entities/invoice.entity';
import type Team from '../entities/team.entity';
import Contract from '../entities/contract.entity';
import { type TransactionDetails } from '../types/input/invoice';

import {
  type FindOptionsRelations,
  type FindOptionsSelect,
  type FindOptionsWhere,
  type FindOptionsOrder,
  type DeepPartial,
} from 'typeorm';

const transactionRepository = AppDataSource.getRepository(Transaction);
const contractRepository = AppDataSource.getRepository(Contract);

export const findTransaction = async (query: any) => transactionRepository.findOne(query);
export const findContractBy = async (where: any) => contractRepository.findOneBy(where);

export const createInvoiceTransaction = async (user: User, team: Team, invoices: Invoice[], transactionDetails: TransactionDetails, tokenPrice: number) => {
  const options: DeepPartial<Transaction> = {
    invoices,
    user,
    team,
    ...transactionDetails,
    token_price: tokenPrice,
  };

  options.contracts = await findContractBy({
    address: transactionDetails.contract,
    protocol: transactionDetails.protocol,
  });

  return AppDataSource.manager.save(AppDataSource.manager.create(Transaction, options));
};

export const findAllTransactions = async (
  where: FindOptionsWhere<Transaction> = {},
  select: FindOptionsSelect<Transaction> = {},
  relations: FindOptionsRelations<Transaction> = {},
  order: FindOptionsOrder<Transaction> = {}) => transactionRepository.find({
  where,
  select,
  relations,
  order,
});

export const findTransactions = async (query: any) => transactionRepository.find(query);

export const getTransactionsAmount = async (query: any) => transactionRepository
  .createQueryBuilder('transaction')
  .select('SUM(amount)', 'amount')
  .addSelect('SUM(fee)', 'fee')
  .addSelect('SUM("gasPrice")', 'gas')
  .addSelect('token')
  .where(query.where)
  .groupBy('token')
  .getRawMany();

export const getTransactionsCount = async (query: any) => transactionRepository
  .createQueryBuilder('transaction')
  .where(query.where)
  .getCount();
