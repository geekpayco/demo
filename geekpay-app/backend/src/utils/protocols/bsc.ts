import { type ProtocolAdapter } from '../protocol-adapter';
import { type ContractInvoice } from '../../controllers/invoice.controller';

export const registerUser = async (account_id: string, is_contractor: boolean) => Promise.resolve([account_id, is_contractor]);

export const createInvoice = async (invoice: ContractInvoice) => Promise.resolve(invoice);

export const approveForWithdraw = async (invoice_id: number[]) => Promise.resolve(invoice_id);

const adapter: ProtocolAdapter = { createInvoice, registerUser, approveForWithdraw };

export default adapter;
