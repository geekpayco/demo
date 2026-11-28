import { yupResolver } from '@hookform/resolvers/yup'
import { ArrowBack, ChevronRight, Google, LinkedIn } from '@mui/icons-material'
import app_config from 'config/app_config'

import buttonStyles from 'constants/buttonSettings'
import { AUTH, INVITE_PROPS, SIGNUP_ROLE } from 'constants/localStorageKeys'
import paths from 'navigation/paths'
import React, { Fragment, useEffect, useLayoutEffect, useState } from 'react'
import { Controller, SubmitHandler, useForm } from 'react-hook-form'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useSearchParams } from 'react-router-dom'
import {
	IResolveParams,
	LoginSocialGoogle,
	LoginSocialLinkedin,
} from 'reactjs-social-login'
import {
	forgotPasswordRequest,
	otpValidateRequest,
	setIsOtpRequired,
	signInRequest,
	updateUserRequest,
} from 'redux/authForm/reducer'
import { selectAuthForm } from 'redux/authForm/selectors'
import { ProtocolEnumType } from 'redux/invoice/types'
import { sendRegistrationDataRequest } from 'redux/registration/reducer'
import { selectRegistrationData } from 'redux/registration/selectors'
import { sendSingleSignOnDataRequest } from 'redux/singleSignOn/reducer'
import { selectSingleSignOnData } from 'redux/singleSignOn/selectors'
import { selectUser } from 'redux/user/selectors'
import {
	IInviteProps,
	PromoCampaignEnumType,
	RoleEnumType,
	SubscriptionEnumType,
} from 'redux/user/types'

import {
	Button,
	CheckBox,
	H2,
	HelperText,
	Input,
	Logo,
	ToggleGroupButton,
} from 'share'

import { signUpRoleList } from 'utils/wallets'
import { sendGtagEvent } from 'utils/userUtils'
import * as Yup from 'yup'
import { selectVerification } from 'redux/verification/selectors'

import './index.scss'

export type ITypeOfForm =
	| 'signUp'
	| 'createUser'
	| 'contractorSignUp'
	| 'signIn'
	| 'forgotPassword'
	| 'otp'

interface FormMapper {
	name:
		| 'email'
		| 'name'
		| 'surname'
		| 'walletAccount'
		| 'password'
		| 'termsOfUse'
		| 'otpToken'
		| 'role'
		| 'protocol'
	label: string
	formType: ITypeOfForm[]
	type: string
}

export interface IFormInputs {
	email: string
	name: string
	surname: string
	password: string
	walletAccount: string
	otpToken: string
	role: string
	protocol: string
	termsOfUse: boolean
	packageType: string | null
	campaign: string
}

interface ISignUpFormProps {
	type?: ITypeOfForm
}

const roleOptionsCompany = [
	'pay your contractors',
	'send payments in stablecoins on different blockchains',
	'secure funds delivery with escrow contract',
	'get full transparency of your expenses',
]

const roleOptionsContractor = [
	'receive payments in stablecoins',
	'work with many clients in one way',
	'build your reports',
	'track your expenses',
]

const { TEXT, SECONDARY, FULL_W, BIG_H, CONTAINED } = buttonStyles

const FORM_MAPPER: FormMapper[] = [
	{
		name: 'password',
		label: 'Password',
		formType: ['signIn', 'createUser', 'contractorSignUp'],
		type: 'password',
	},
	{
		name: 'name',
		label: 'Name',
		formType: ['createUser', 'contractorSignUp'],
		type: 'text',
	},
	{
		name: 'surname',
		label: 'Surname',
		formType: ['createUser', 'contractorSignUp'],
		type: 'text',
	},
	{
		name: 'termsOfUse',
		label: '',
		formType: ['createUser', 'contractorSignUp'],
		type: 'checkbox',
	},
	{
		name: 'otpToken',
		label: 'One-time password from your 2FA app',
		formType: ['otp'],
		type: 'text',
	},
	{
		name: 'role',
		label: '',
		formType: ['createUser'],
		type: 'text',
	},
	{
		name: 'protocol',
		label: '',
		formType: ['createUser'],
		type: 'text',
	},
]

const companyFormSchemaFields = {
	email: Yup.string().required('Email is required'),
}

const regularFormSchemaFields = {
	name: Yup.string().optional(),
	surname: Yup.string().optional(),
	password: Yup.string()
		.required('Password is required')
		.min(8, 'Password length should be at least 8 characters')
		.max(32, 'Password length must not exceed 32 characters'),
	termsOfUse: Yup.boolean().oneOf(
		[true],
		'You should read and agree to the Privacy Policy and Terms of Service',
	),
}

const getFormSchema = (type: ITypeOfForm) =>
	type === 'contractorSignUp'
		? regularFormSchemaFields
		: {
			...companyFormSchemaFields,
			...regularFormSchemaFields,
		}

const createUserFormSchema = Yup.object().shape(getFormSchema('createUser'))
const contractorSignUpFormSchema = Yup.object().shape(
	getFormSchema('contractorSignUp'),
)

const forgotPasswordSchema = Yup.object().shape({
	email: Yup.string().required('Email is required').email(),
})

const signInFormSchema = Yup.object().shape({
	email: Yup.string().required('Email is required').email(),
	password: Yup.string()
		.required('Password is required')
		.min(8, 'Password length should be at least 8 characters')
		.max(32, 'Password length must not exceed 32 characters'),
})

const otpFormSchema = Yup.object().shape({
	otpToken: Yup.string().required('One-time password is required'),
})

const createFormSchema = (typeOfForm: ITypeOfForm) => {
	switch (typeOfForm) {
		case 'signIn':
			return signInFormSchema
		case 'otp':
			return otpFormSchema
		case 'forgotPassword':
			return forgotPasswordSchema
		case 'contractorSignUp':
			return contractorSignUpFormSchema
		default:
			return createUserFormSchema
	}
}

const getButtonParams = (typeForm: ITypeOfForm) => {
	switch (typeForm) {
		case 'signIn':
			return {
				title: 'Sign In',
				callRedux: (formData: IFormInputs) =>
					signInRequest({ email: formData.email, password: formData.password }),
			}

		case 'otp':
			return {
				title: 'Validate',
				callRedux: (formData: IFormInputs) =>
					otpValidateRequest({
						otpToken: formData.otpToken,
					}),
			}

		case 'forgotPassword':
			return {
				title: 'Reset Password',
				callRedux: (formData: IFormInputs) =>
					forgotPasswordRequest({ email: formData.email }),
			}

		case 'contractorSignUp':
			return {
				title: 'Sign Up',
				callRedux: (formData: IFormInputs, verificationCode?: string) =>
					updateUserRequest({
						...formData,
						verificationCode: verificationCode as string,
					}),
			}

		default:
			return {
				title: 'Sign Up',
				callRedux: sendRegistrationDataRequest,
			}
	}
}

const SignInUpForm: React.FC<ISignUpFormProps> = ({ type = 'signUp' }) => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const location = useLocation()
	const [searchParams] = useSearchParams()

	const { verificationCode } = useParams()

	const { registrationSuccess, loading } = useSelector(selectRegistrationData)
	const { ssoLoading, ssoSuccess } = useSelector(selectSingleSignOnData)
	const { isLoading, requestCompletedSuccess, isOtpRequired } =
		useSelector(selectAuthForm)
	const { isSetUserAccountLoading } = useSelector(selectUser)
	const { isVerificationRequestSuccess } = useSelector(selectVerification)

	const state = typeof location.state === 'string' ? location.state : null

	const packageType = searchParams.get('package')
	const campaign = searchParams.get('promo') || PromoCampaignEnumType.NO_CAMPAIGN
	const redirectPath = searchParams.get('path')

	const formType = state || type

	const inviteStorage = localStorage.getItem(INVITE_PROPS)
	const inviteProps: IInviteProps =
		inviteStorage && formType === 'createUser' ? JSON.parse(inviteStorage) : {}

	const typeOfForm = formType as ITypeOfForm
	const formSchema = createFormSchema(typeOfForm)
	const [role, setRole] = useState(
		inviteProps?.role ??
		localStorage.getItem(SIGNUP_ROLE) ??
		RoleEnumType.COMPANY,
	)

	const {
		handleSubmit,
		control,
		resetField,
		formState: { errors, isValid },
	} = useForm<IFormInputs>({
		mode: 'onTouched',
		resolver: yupResolver(formSchema),
		defaultValues: {
			email: '',
			name: '',
			surname: '',
			walletAccount: '',
			password: '',
			otpToken: '',
			termsOfUse: false,
			protocol: inviteProps?.protocol ?? ProtocolEnumType.NEAR,
			role,
			packageType,
			campaign,
		},
	})

	const onSubmit: SubmitHandler<IFormInputs> = (formData) => {
		const { callRedux } = getButtonParams(typeOfForm)

		dispatch(
			typeOfForm === 'contractorSignUp' && verificationCode
				? callRedux(formData, verificationCode)
				: callRedux(formData),
		)
	}

	const onResolve = (resolveParams: IResolveParams) => {
		dispatch(
			sendSingleSignOnDataRequest({
				provider: resolveParams.provider,
				access_token: resolveParams.data?.access_token,
				form_type: formType as ITypeOfForm,
				protocol: inviteProps?.protocol ?? ProtocolEnumType.NEAR,
				role,
				packageType,
				campaign,
				verificationCode,
			}),
		)
	}

	const doNothing = () => {}

	const onRoleChange = (
		event: React.MouseEvent<HTMLElement>,
		value: string | null,
	) => {
		if (value) {
			setRole(value as RoleEnumType)

			if (value !== RoleEnumType.MEMBER) {
				localStorage.setItem(SIGNUP_ROLE, value)
			}
		}
	}

	const pasteHandler = (event: React.ClipboardEvent<HTMLInputElement>) => {
		event.preventDefault()

		const data = event.clipboardData.getData('Text')

		return data.replace(/\s/g, '')
	}

	const getPageTitle = (currentFormType: ITypeOfForm) => {
		switch (currentFormType) {
			case 'signIn':
			case 'otp':
				return 'Sign In'
			case 'forgotPassword':
				return 'Reset password'
			default:
				return 'Sign Up'
		}
	}

	useLayoutEffect(() => {
		localStorage.removeItem(AUTH)

		if (typeOfForm === 'signUp' && localStorage.getItem(INVITE_PROPS)) {
			localStorage.removeItem(INVITE_PROPS)
		}

		resetField('email')
		resetField('password')
		resetField('name')
		resetField('surname')
		resetField('termsOfUse')
		resetField('otpToken')
	}, [typeOfForm])

	useEffect(() => {
		if (typeOfForm === 'createUser' && registrationSuccess) {
			sendGtagEvent('sign_up', {
				role,
				method: 'email',
				protocol: inviteProps?.protocol ?? ProtocolEnumType.NEAR,
				packageType: packageType ?? SubscriptionEnumType.ESCROW,
				campaign: campaign ?? PromoCampaignEnumType.NO_CAMPAIGN,
			})

			navigate(paths.emailSent)
		} else if (typeOfForm === 'forgotPassword' && requestCompletedSuccess) {
			navigate(paths.signIn)
		} else if (requestCompletedSuccess || ssoSuccess) {
			if (localStorage.getItem(AUTH)) {
				sendGtagEvent('login', {
					method: ssoSuccess ? 'sso' : 'email',
				})

				navigate(redirectPath ?? paths.invoices)
			} else if (isOtpRequired) {
				navigate(paths.otp)
			}
		}
	}, [requestCompletedSuccess, registrationSuccess, isOtpRequired, ssoSuccess])

	useEffect(() => {
		if (isVerificationRequestSuccess) {
			navigate(paths.invoices)
		}
	}, [isVerificationRequestSuccess])

	useEffect(() => {
		document.title = `${getPageTitle(typeOfForm)} - GeekPay`
	}, [typeOfForm])

	return (
		<form className="form" onSubmit={handleSubmit(onSubmit)}>
			{typeOfForm === 'createUser' ? (
				<>
					{inviteProps?.role ? null : (
						<div className="m-b-half">
							<Button
								type="button"
								onClick={() => navigate(paths.signUp)}
								variant={TEXT}
								buttonStyle="without-uppercase"
							>
								<ArrowBack className="icon-normal"/>
								&nbsp;Back
							</Button>
						</div>
					)}
					<H2 className="m-b text-center">Sign up as a {role}</H2>
				</>
			) : (
				<Logo logoStyle="logo-height-big logo-in-sign"/>
			)}

			{['signIn', 'createUser', 'contractorSignUp'].includes(typeOfForm) ? (
				<>
					<LoginSocialGoogle
						client_id={app_config.env.REACT_APP_GG_APP_ID}
						onResolve={onResolve}
						onReject={doNothing}
						scope="https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile"
						isOnlyGetToken
					>
						<Button
							type="button"
							buttonStyle={`${SECONDARY} ${FULL_W} ${BIG_H} without-uppercase`}
							variant={CONTAINED}
						>
							<Google fontSize="large" className="m-r-quarter"/>
							<span className="without-uppercase text-semi-bold">
								Continue with Google
							</span>
						</Button>
					</LoginSocialGoogle>

					<LoginSocialLinkedin
						client_id={app_config.env.REACT_APP_LINKEDIN_APP_ID}
						client_secret={app_config.env.REACT_APP_LINKEDIN_APP_SECRET}
						redirect_uri={window.location.href}
						onResolve={onResolve}
						onReject={doNothing}
						scope="r_liteprofile r_emailaddress"
						className="m-t m-b"
						isOnlyGetToken
					>
						<Button
							type="button"
							buttonStyle={`${SECONDARY} ${FULL_W} ${BIG_H}`}
							variant={CONTAINED}
						>
							<LinkedIn fontSize="large" className="m-r-quarter"/>
							<span className="without-uppercase text-semi-bold">
								Continue with LinkedIn
							</span>
						</Button>
					</LoginSocialLinkedin>

					<p className="text-center m-b-half m-t-half p-l-half p-r-half form__line-behind">
						OR
					</p>
				</>
			) : null}

			{['signIn', 'createUser', 'forgotPassword'].includes(typeOfForm) ? (
				<>
					<Controller
						name="email"
						control={control}
						defaultValue=""
						render={({ field: { onChange, onBlur, value } }) => (
							<Input
								label={
									<>
										Email
										<span className="form__input-required-mark">*</span>
									</>
								}
								value={value}
								onChange={onChange}
								onBlur={onBlur}
								onPaste={pasteHandler}
								pattern="^\S*$"
							/>
						)}
					/>

					<HelperText className={errors.email ? '' : 'invisible'}>
						{!errors.email?.message ? 'Invalid email' : errors.email?.message}
					</HelperText>
				</>
			) : null}

			{typeOfForm === 'signUp' ? (
				<div className="form__sign-up">
					<H2 className="m-b text-center">
						How would you like to use GeekPay?
					</H2>

					<ToggleGroupButton
						value={role}
						onChange={onRoleChange}
						groupList={signUpRoleList}
					/>

					<div className="grey-box flex-1 padding-half m-t-half m-b">
						<ul>
							{(role === RoleEnumType.COMPANY
									? roleOptionsCompany
									: roleOptionsContractor
							).map((option, i) => (
								<li
									key={option}
									className={`text-small flex align-items-center ${
										i > 0 ? 'm-t-quarter' : ''
									}`}
								>
									<ChevronRight className="icon-small"/> {option}
								</li>
							))}
						</ul>
					</div>

					<Button
						type="button"
						buttonStyle={`${SECONDARY} ${FULL_W} ${BIG_H}`}
						variant={CONTAINED}
						onClick={() => navigate(paths.createUser)}
					>
						<span className="without-uppercase text-semi-bold">Continue</span>
					</Button>
				</div>
			) : (
				FORM_MAPPER.map((input) => {
					const isShow = input.formType.includes(typeOfForm)

					return (
						isShow && (
							<Fragment key={input.name}>
								<Controller
									name={input.name}
									control={control}
									defaultValue=""
									render={({ field: { onChange, onBlur, value } }) =>
										input.type !== 'checkbox' ? (
											<>
												<Input
													label={
														<>
															{input.label}
															<span
																className={`form__input-required-mark ${
																	['name', 'surname'].includes(input.name) ? 'hide' : ''
																}`}
															>
																*
															</span>
														</>
													}
													type={input.type}
													value={value as string}
													onChange={onChange}
													onBlur={onBlur}
													inputProps={{
														autoComplete: [
															'walletAccount',
															'otpToken',
														].includes(input.name)
															? 'off'
															: null,
													}}
													className={
														['role', 'protocol'].includes(input.name)
															? 'd-none'
															: ''
													}
												/>
												{input.name === 'walletAccount' ? (
													<p className="create-near-wallet-account">
														Don&apos;t have an account?&nbsp;
														<a
															href={
																app_config.env.REACT_APP_CREATE_NEAR_WALLET_SITE
															}
															target="_blank"
															rel="noopener noreferrer"
															className="text-underline"
														>
															Create new
														</a>
													</p>
												) : null}
											</>
										) : (
											<CheckBox
												className="terms-of-use-checkbox"
												onClick={(isChecked) => {
													onChange(isChecked)
													onBlur()
												}}
												checked={value as boolean}
											>
												<span className="terms-of-use-msg">
													I have read and agree to the{' '}
													<a
														href="https://www.geekpay.co/privacy-policy"
														target="_blank"
														rel="noreferrer"
														className="text-underline"
													>
														Privacy Policy
													</a>{' '}
													<br/>
													and{' '}
													<a
														href="https://www.geekpay.co/general-terms-conditions"
														target="_blank"
														rel="noreferrer"
														className="text-underline"
													>
														Terms of Service
													</a>
													<span className="form__input-required-mark">*</span>
												</span>
											</CheckBox>
										)
									}
								/>

								{['role', 'protocol'].includes(input.name) ? null : (
									<HelperText
										className={
											errors[input.name] && !isValid ? '' : 'invisible'
										}
									>
										{errors[input.name]?.message}
									</HelperText>
								)}
							</Fragment>
						)
					)
				})
			)}

			{typeOfForm === 'signIn' ? (
				<div className="flex justify-end m-b-half">
					<Button
						type="button"
						variant={TEXT}
						buttonStyle="without-uppercase"
						onClick={() => {
							navigate(paths.forgotPassword)
						}}
					>
						<span className="text-semi-bold">Forgot your password?</span>
					</Button>
				</div>
			) : null}

			{typeOfForm !== 'signUp' ? (
				<div className="p-t-half">
					<Button
						type="submit"
						buttonStyle={`${SECONDARY} ${FULL_W} ${BIG_H}`}
						variant={CONTAINED}
					>
						<span className="without-uppercase text-semi-bold text-dark">
							{getButtonParams(typeOfForm).title}
						</span>
					</Button>
				</div>
			) : null}

			{['signUp', 'createUser', 'contractorSignUp'].includes(typeOfForm) ? (
				<p className="form__footer">
					Already have an account?&nbsp;
					<Button
						type="button"
						variant={TEXT}
						buttonStyle="without-uppercase"
						onClick={() => {
							navigate(paths.signIn)
						}}
					>
						<span className="text-semi-bold text-primary">Sign In</span>
					</Button>
				</p>
			) : null}

			{typeOfForm === 'otp' ? (
				<p className="form__footer">
					<Button
						type="button"
						variant={TEXT}
						buttonStyle="without-uppercase"
						onClick={() => {
							dispatch(setIsOtpRequired({ isOtpRequired: false }))
							navigate(paths.signIn)
						}}
					>
						<ArrowBack className="icon-normal"/>
						&nbsp;
						<span className="text-semi-bold">Back to Sign In</span>
					</Button>
				</p>
			) : null}

			{typeOfForm === 'signIn' ? (
				<p className="form__footer">
					Don&apos;t have an account?&nbsp;
					<Button
						type="button"
						variant={TEXT}
						buttonStyle="without-uppercase"
						onClick={() => {
							navigate(paths.signUp)
						}}
					>
						<span className="text-semi-bold text-primary">Sign Up</span>
					</Button>
				</p>
			) : null}

			{['forgotPassword'].includes(typeOfForm) ? (
				<p className="form__footer">
					Do you remember your password?&nbsp;
					<Button
						type="button"
						variant={TEXT}
						buttonStyle="without-uppercase"
						onClick={() => {
							navigate(paths.signIn)
						}}
					>
						<span className="text-semi-bold text-primary">Sign In</span>
					</Button>
				</p>
			) : null}

			{isLoading || isSetUserAccountLoading || ssoLoading || loading ? (
				<span className="loader"/>
			) : null}
		</form>
	)
}

export default SignInUpForm
