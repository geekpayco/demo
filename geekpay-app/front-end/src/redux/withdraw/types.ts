export interface IWithdrawState {
	isLoadingWithdraw: boolean
	isWithdrawReady: boolean
	invoiceId?: string
}

export type IWithdrawPayload = {
	invoiceId: string
}
