import { yupResolver } from '@hookform/resolvers/yup'
import { IconButton } from '@mui/material'
import { IFormInputs } from 'components/SignInUpForm'
import React, { Fragment, useEffect, useState } from 'react'
import { Controller, SubmitHandler, useForm } from 'react-hook-form'
import { useDispatch, useSelector } from 'react-redux'
import QRCode from 'qrcode'
import { Clear } from '@mui/icons-material'
import { otpVerifyRequest } from 'redux/authForm/reducer'
import { selectAuthForm } from 'redux/authForm/selectors'

import { Button, H2, HelperText, Input } from 'share'

import buttonStyles from 'constants/buttonSettings'

import './index.scss'
import * as Yup from 'yup'

const { SECONDARY, PRIMARY, FULL_W, MEDIUM_H, CONTAINED, MARGIN_LEFT } =
	buttonStyles

type IFormNameTypes = 'otpToken'

interface FormMapper {
	name: IFormNameTypes
	label: string
	type: string
}

const otpFormSchema = Yup.object().shape({
	otpToken: Yup.string().required('One-time password is required'),
})

const FORM_MAPPER: FormMapper[] = [
	{
		name: 'otpToken',
		label: 'One-time password from your 2FA app',
		type: 'text',
	},
]

interface ITwoFactorAuthModal {
	otpAuthUrl: string
	base32: string
	onClose: () => void
}

const TwoFactorAuthFormModal: React.FC<ITwoFactorAuthModal> = ({
	otpAuthUrl,
	base32,
	onClose,
}) => {
	const dispatch = useDispatch()

	const { isLoading, requestOtpVerifySuccess } = useSelector(selectAuthForm)

	const [qrCodeUrl, setQrCodeUrl] = useState('')

	const {
		handleSubmit,
		control,
		formState: { errors, isValid },
	} = useForm<Pick<IFormInputs, 'otpToken'>>({
		mode: 'onTouched',
		resolver: yupResolver(otpFormSchema),
		defaultValues: {
			otpToken: '',
		},
	})

	const onSubmit: SubmitHandler<Pick<IFormInputs, 'otpToken'>> = (formData) => {
		dispatch(otpVerifyRequest(formData))
	}

	useEffect(() => {
		if (requestOtpVerifySuccess) {
			onClose()
		}
	}, [requestOtpVerifySuccess])

	useEffect(() => {
		QRCode.toDataURL(otpAuthUrl).then(setQrCodeUrl)
	}, [])

	return (
		<>
			<H2 className="flex align-items-center text-semi-bold justify-center">
				Enable Two-Factor Authentication (2FA)
				<IconButton onClick={onClose} className="close">
					<Clear fontSize="large" />
				</IconButton>
			</H2>

			<p className="m-t-half m-b text-medium">Common configuration steps:</p>

			<p className="m-t-half">
				<span className="w-24 d-inline-block text-bold">1.</span>
				Install Google Authenticator, Authy or other authenticator app. <br />
			</p>

			<p className="m-t">
				<span className="w-24 d-inline-block text-bold">2.</span>
				In the authenticator app, press &quot;+&quot; icon. <br />
			</p>

			<p className="m-t">
				<span className="w-24 d-inline-block text-bold">3.</span>
				Select &quot;Scan a barcode (or QR code)&quot;. <br />
			</p>

			<p className="m-t">
				<span className="w-24 d-inline-block text-bold">4.</span>
				Use your phone camera to scan QR code:
			</p>
			<div className="flex justify-center">
				<img
					className="two-factor-auth__qr-code"
					src={qrCodeUrl}
					alt="qrcode url"
				/>
			</div>

			<p>
				<span className="w-24 d-inline-block text-bold">4.1.</span>
				Alternatively, manually add secret code into your app:
			</p>

			<p className="two-factor-auth__code text-semi-bold text-center h4">
				{base32}
			</p>

			<p className="m-t">
				<span className="w-24 d-inline-block text-bold">5.</span>
				Please verify the authentication code:
			</p>

			<form onSubmit={handleSubmit(onSubmit)}>
				{FORM_MAPPER.map((input) => (
					<Fragment key={input.name}>
						<Controller
							name={input.name}
							control={control}
							defaultValue=""
							render={({ field: { onChange, onBlur, value } }) => (
								<Input
									label={input.label}
									type={input.type}
									value={value}
									onChange={onChange}
									onBlur={onBlur}
								/>
							)}
						/>
						<HelperText
							className={errors[input.name] && !isValid ? '' : 'invisible'}
						>
							{errors[input.name]?.message || 'invisible'}
						</HelperText>
					</Fragment>
				))}

				<div className="form__buttons m-t-half">
					<Button
						type="button"
						buttonStyle={`${SECONDARY} ${MEDIUM_H} ${FULL_W}`}
						variant={CONTAINED}
						onClick={onClose}
					>
						Cancel
					</Button>
					<Button
						type="submit"
						buttonStyle={`${PRIMARY} ${FULL_W} ${MEDIUM_H} ${MARGIN_LEFT}`}
						variant={CONTAINED}
						disabled={!isValid}
					>
						Verify
					</Button>
				</div>
			</form>

			{isLoading ? <span className="loader" /> : null}
		</>
	)
}

export default TwoFactorAuthFormModal
