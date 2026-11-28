import {
  type ContractEnumType,
  type InvoicePaymentMethodEnumType,
  type InvoiceStatus,
  type OperationEnumType,
  type ProtocolEnumType, type RoleEnumType, type WalletAccountBalanceToken,
  type WalletEnumType,
} from '../../entities/model.entity';
import type Tag from '../../entities/tag.entity';
import type User from '../../entities/user.entity';
import type Team from '../../entities/team.entity';

export type InvoiceRowData = {
  description: string;
  qty: string;
  unitPrice: string;
  amount: number;
};

export type InvoiceUser = {
  id: string;
  name: string;
  surname: string;
  email: string;
  role: RoleEnumType;
};

export type InvoiceInput = {
  id: string;
  custom_invoice_id: null | string;
  receiver_account_id: null | string;
  receiver: User;
  sender: User;
  team?: Team | null;
  tokens: {
    [key in string]?: {
      units: InvoiceRowData[];
    }
  };
  comment: string;
  status: InvoiceStatus;
  token: WalletAccountBalanceToken;
  payment_method?: InvoicePaymentMethodEnumType;
  total_amount: number;
  created_on_blockchain: boolean;
  created_at: string;
  tags?: Tag[];
};

export type TransactionDetails = {
  hash: string;
  account: string;
  contract: ContractEnumType;
  operation: OperationEnumType;
  protocol: ProtocolEnumType;
  wallet: WalletEnumType;
  token: WalletAccountBalanceToken;
  total: number;
};
