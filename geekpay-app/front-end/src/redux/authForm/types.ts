import { IFormInputs } from 'components/SignInUpForm'
import { ProtocolEnumType } from 'redux/invoice/types'

export interface IOtpGenerateResponse {
	base32: string
	otpauth_url: string
}

export interface IAuthFormState {
	isLoading: boolean
	isOtpRequired: boolean
	requestCompletedSuccess: boolean
	requestOtpVerifySuccess: boolean
	requestOtpValidateSuccess: boolean
	requestOtpGenerateSuccess: boolean
	requestOtpDisableSuccess: boolean
	requestChangePasswordCompletedSuccess: boolean
	otpGenerate?: IOtpGenerateResponse
	protocol?: ProtocolEnumType
	provider?: string
	ssoUserId?: string
	email?: string
	password?: string
}

export interface IUpdatePayload extends IFormInputs {
	verificationCode: string
	check?: boolean
}

export interface IUpdateCheckPayload {
	verificationCode: string
	check: boolean
}

export interface IChangePassword
	extends Pick<IFormInputs, 'password'> {
	verificationCode?: string
	currentPassword?: string
}
