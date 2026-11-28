export interface IPayState {
	isProceedPaymentLoading: boolean
	isRequestSuccess: boolean
}

export interface IPaymentRequest {
	invoiceIds: string[]
	tokenPrice: number
}
