import { type ContractInvoice } from '../controllers/invoice.controller';
import { ProtocolEnumType } from '../entities/model.entity';
import Near from './protocols/near';
import Eth from './protocols/eth';
import Tron from './protocols/tron';
import Bsc from './protocols/bsc';
import Polygon from './protocols/polygon';

export type ProtocolAdapter = {
  createInvoice: (invoice: ContractInvoice) => Promise<any>;
  registerUser: (account_id: string, is_contractor: boolean) => Promise<any>;
  approveForWithdraw: (invoice_id: number[]) => Promise<any>;
};
const getInstanceByProtocol = (protocol: ProtocolEnumType): ProtocolAdapter => {
  switch (protocol) {
    case ProtocolEnumType.NEAR:
      return Near;
    case ProtocolEnumType.ETH:
      return Eth;
    case ProtocolEnumType.TRON:
      return Tron;
    case ProtocolEnumType.BSC:
      return Bsc;
    case ProtocolEnumType.POLYGON:
      return Polygon;
    default:
      throw new Error('Protocol not implemented');
  }
};

export const registerUserByProtocol = async (protocol: ProtocolEnumType, account_id: string, is_contractor: boolean) => {
  const instance = getInstanceByProtocol(protocol);

  return instance.registerUser(account_id, is_contractor);
};

export const createInvoiceByProtocol = async (protocol: ProtocolEnumType, invoice: ContractInvoice) => {
  const instance = getInstanceByProtocol(protocol);

  return instance.createInvoice(invoice);
};

export const approveForWithdrawByProtocol = async (protocol: ProtocolEnumType, invoice_id: number[]) => {
  const instance = getInstanceByProtocol(protocol);

  return instance.approveForWithdraw(invoice_id);
};
