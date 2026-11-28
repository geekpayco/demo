import {
	IInvoice,
	IInvoicesUserReviews,
	IStatusType,
	ProtocolEnumType,
} from 'redux/invoice/types'
import { ITag } from 'redux/tag/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

export interface IInvoicesFilters {
	sortBy?: string
	direction?: string
	page?: number
	protocol?: ProtocolEnumType
	dateRange?: string[] | null
	tags?: ITag[]
	searchInput?: string
	userId?: string
	status?: IStatusType[]
	token?: WalletAccountBalanceToken
	archive?: boolean
}

export interface IInvoicesReadyToPay {
	invoices: IInvoice[],
	protocols: ProtocolEnumType[],
	tokens: WalletAccountBalanceToken[],
}

export interface IInvoicesState {
	invoices: IInvoice[]
	invoicesUserReviews?: IInvoicesUserReviews
	invoicesUserReviewsCount?: number
	invoicesCount: {
		[key in IStatusType]?: number
	}
	invoicesTotal: {
		amount: number
		token: WalletAccountBalanceToken
	}[]
	invoicesInArchive: number
	isLoading: boolean
	isFirstLoading?: boolean
	filters: IInvoicesFilters

	isInvoicesReadyToPayLoading: boolean,
	invoicesReadyToPay: IInvoicesReadyToPay,
}
