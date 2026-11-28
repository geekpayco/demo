import { IMyUserState } from './myUser/types'
import { IInvoiceReportsState } from './invoiceReports/types'
import { ISingleSignOnState } from './singleSignOn/types'
import { ITagState } from './tag/types'
import { IAuthFormState } from './authForm/types'
import { ICheckoutState } from './checkout/types'
import { IUserListState } from './userList/types'
import { IInvoiceState } from './invoice/types'
import { IInvoicesState } from './invoices/types'
import { ILogoutState } from './logout/types'
import { IMainPageControllerState } from './mainPageController/types'
import { IAccountState } from './walletAccount/types'
import { INotificationState } from './notification/types'
import { IPayState } from './pay/types'
import { IRegistrationState } from './registration/types'
import { IUserState, IUserWallet } from './user/types'
import { IVerificationState } from './verification/types'
import { IWithdrawState } from './withdraw/types'
import { ICoinPricesState } from './coinPrices/types'
import { IMemberListState } from './memberList/types'
import { INearIntentsState } from './nearIntents/types'

export interface IStore {
	authForm: IAuthFormState
	registration: IRegistrationState
	singleSignOn: ISingleSignOnState
	notification: INotificationState
	verification: IVerificationState
	userList: IUserListState
	memberList: IMemberListState
	myUser: IMyUserState
	user: IUserState
	invoice: IInvoiceState
	pay: IPayState
	walletAccount: IAccountState
	checkout: ICheckoutState
	mainPageController: IMainPageControllerState
	invoices: IInvoicesState
	invoiceReports: IInvoiceReportsState
	logout: ILogoutState
	withdraw: IWithdrawState
	tag: ITagState
	coinPrices: ICoinPricesState
	activeWallet: IUserWallet
	nearIntents: INearIntentsState
}
