import { ITypeOfForm } from 'components/SignInUpForm'

export interface ISingleSignOnState {
	ssoLoading: boolean
	ssoSuccess: boolean
}

export interface ISingleSignOnParams {
	provider: string
	access_token: string
	form_type: ITypeOfForm
	role: string
	protocol: string
	packageType: string | null
	campaign: string | null
	verificationCode?: string
}
