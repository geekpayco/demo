import { ContractEnumType, IInvoice } from 'redux/invoice/types'

export interface ICheckoutState {
	isLoading: boolean
	checkoutInvoices: IInvoice[]
	checkoutContractFeePercent: number
	checkoutContract?: ContractEnumType
}

export interface IInvoicesForCheckoutResponse {
	invoices: IInvoice[]
	feePercent: number
	contract: ContractEnumType
}
