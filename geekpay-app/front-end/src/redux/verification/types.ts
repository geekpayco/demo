export interface IVerificationState {
	isLoading: boolean
	isVerificationRequestSuccess: boolean
	isVerificationResendAvailable: boolean
	isVerificationResendSuccess: boolean
	verificationCode: string | null
	email: string | null
}
