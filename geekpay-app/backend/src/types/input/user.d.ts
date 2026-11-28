import { type InvoiceInput } from './invoice';

export type User = {
  balances: Record<string, number>;
  account_id: string;
  created_at: string;
  email: string;
  surname: string;
  id: string;
  name: string;
  role: string;
  uid: string;
  updated_at: string;
  verified: boolean;
  invoices: InvoiceInput[];
};

export type UserInfo = {
  companyLegalName: string;
  address: string;
  representative: string;
};
