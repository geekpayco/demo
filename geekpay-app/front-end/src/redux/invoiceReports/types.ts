import { IInvoice, ProtocolEnumType } from 'redux/invoice/types'
import { ITag } from 'redux/tag/types'
import { ITeam } from 'redux/user/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

export interface IInvoiceReport {
	id: string
	created_at: string
	hash: string
	amount: number
	gasPrice: number
	gasUsed: number
	fee: number
	invoices: IInvoice[]
	token: WalletAccountBalanceToken
	protocol: ProtocolEnumType
	team: ITeam
}

export interface IInvoiceReportAmount {
	amount: number
	fee: number
	gas: number
	token: WalletAccountBalanceToken
}

export interface IInvoiceReportsState {
	invoiceReports: IInvoiceReport[]
	isLoading: boolean
	isFirstLoading?: boolean
	isGenerateCsvLoading: boolean
	generateCsv?: boolean
	filters: {
		sortBy?: string
		direction?: string
		page?: number
		dateRange?: string[] | null
		protocol?: ProtocolEnumType
		token?: WalletAccountBalanceToken
		tags?: ITag[]
		searchInput?: string
		account?: string
	}
	total: {
		amounts: IInvoiceReportAmount[]
		count: number
	}
}
