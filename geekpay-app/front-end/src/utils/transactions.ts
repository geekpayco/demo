import app_config from 'config/app_config'
import {
	ContractEnumType,
	IUpdateInvoiceTransactionDetails,
	OperationEnumType,
	ProtocolEnumType,
	WalletEnumType,
} from 'redux/invoice/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

export const getWalletType = (walletName: string) =>
	Object.values(WalletEnumType).includes(walletName as WalletEnumType)
		? (walletName as WalletEnumType)
		: WalletEnumType.UNKNOWN_WALLET

const getContractByProtocol = (protocol: ProtocolEnumType): ContractEnumType => {
	switch (protocol) {
		case ProtocolEnumType.NEAR:
			return app_config.env.REACT_APP_NEAR_CONTRACT as ContractEnumType
		case ProtocolEnumType.ETH:
			return app_config.env.REACT_APP_ETH_CONTRACT as ContractEnumType
		case ProtocolEnumType.TRON:
			return app_config.env.REACT_APP_TRON_CONTRACT as ContractEnumType
		case ProtocolEnumType.POLYGON:
			return app_config.env.REACT_APP_POLYGON_CONTRACT as ContractEnumType
		default:
			return app_config.env.REACT_APP_BSC_CONTRACT as ContractEnumType
	}
}

export const getTransactionDetails = (
	operation: OperationEnumType,
	transactionHash: string,
	walletAccount: string,
	walletName: string,
	protocol: ProtocolEnumType,
	token: WalletAccountBalanceToken,
	amount: number,
	gasUsed: number,
	gasPrice: number,
	fee = 0,
	contract?: ContractEnumType,
): IUpdateInvoiceTransactionDetails => ({
	operation,
	hash: transactionHash,
	account: walletAccount,
	wallet: getWalletType(walletName),
	contract: contract ?? getContractByProtocol(protocol),
	fee,
	token,
	protocol,
	amount,
	gasUsed,
	gasPrice,
})
