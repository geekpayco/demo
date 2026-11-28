import { WalletTransactionRoleEnumType } from 'redux/user/types';

export interface UserWalletInterface {
	id?: string
	name?: string
	active?: boolean
	type?: WalletTransactionRoleEnumType
	created?: string
	updated?: string
}
