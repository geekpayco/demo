import ChangePassword from 'components/ChangePassword'
import ProfileFormModal from 'components/ProfileFormModal'
import TwoFactorAuth from 'components/TwoFactorAuthFormModal'
import ProfileAvatar from 'components/ProfileAvatar'
import React, { useState } from 'react'
import { useUpdateEffect } from 'react-use'
import { otpDisableRequest, otpGenerateRequest } from 'redux/authForm/reducer'
import { selectAuthForm } from 'redux/authForm/selectors'
import { useDispatch, useSelector } from 'react-redux'
import { Button, Modal } from 'share'

import { selectUser } from 'redux/user/selectors'

import buttonStyles from 'constants/buttonSettings'

import './index.scss'

const { SECONDARY, SMALL_H, CONTAINED } = buttonStyles

const Profile = () => {
	const dispatch = useDispatch()

	const [modalType, setModalType] = useState<string | null>(null)

	const { isLoadingUser, user } = useSelector(selectUser)

	const { isLoading, otpGenerate, requestOtpGenerateSuccess } =
		useSelector(selectAuthForm)

	const closeModal = () => {
		setModalType(null)
	}

	const onSetupTwoFactorAuth = () => {
		dispatch(otpGenerateRequest())
	}

	const onDisableTwoFactorAuth = () => {
		dispatch(otpDisableRequest())
	}

	useUpdateEffect(() => {
		if (requestOtpGenerateSuccess && otpGenerate && modalType !== '2fa') {
			setModalType('2fa')
		}
	}, [otpGenerate])

	return isLoadingUser ? (
		<span className="loader" />
	) : (
		<div>
			<div className="m-t">
				<ProfileAvatar/>
			</div>

			<div className="flex">
				<div className="personal-info grey-box padding m-l m-b m-t">
					<div className="flex space-between align-items-center m-b">
						<p className="h4 text-bold">Personal information</p>

						<Button
							type="button"
							buttonStyle={`${SECONDARY} ${SMALL_H}`}
							variant={CONTAINED}
							onClick={() => setModalType('profile')}
						>
							Edit
						</Button>
					</div>
					<div className="m-b-half flex">
						<div className="w-90 d-inline-block">First name</div>
						<div className="text-bold text-ellipsis flex-1">{user.name}</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-90 d-inline-block">Last name</div>
						<div className="text-bold text-ellipsis flex-1">{user.surname}</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-90 d-inline-block">Email</div>
						<div className="text-bold text-ellipsis flex-1">{user.email}</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-90 d-inline-block">Address</div>
						<div className="text-bold text-ellipsis flex-1">{user.address || 'n/a'}</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-90 d-inline-block">Role</div>
						<div className="text-bold text-ellipsis flex-1 capitalize">
							{user.role}
						</div>
					</div>
				</div>

				<div className="grey-box flex-1 padding m-l-half m-b m-r m-t">
					<p className="h4 text-bold m-b">Account security</p>

					<div className="flex space-between align-items-center">
						<p className="h5 text-bold">Two-factor authentication</p>

						{user.otp_enabled && user.otp_verified ? (
							<Button
								type="button"
								buttonStyle={`${SECONDARY} ${SMALL_H}`}
								variant={CONTAINED}
								onClick={onDisableTwoFactorAuth}
								disabled={isLoading}
							>
								Disable 2FA
							</Button>
						) : (
							<Button
								type="button"
								buttonStyle={`${SECONDARY} ${SMALL_H}`}
								variant={CONTAINED}
								onClick={onSetupTwoFactorAuth}
								disabled={isLoading}
							>
								Enable 2FA
							</Button>
						)}
					</div>

					<p className="m-t-half">
						Increase your account security
						<br />
						by enabling two-factor authentication (2FA).
					</p>

					<div className="flex space-between align-items-center m-t">
						<p className="h5 text-bold">Password</p>

						<Button
							type="button"
							buttonStyle={`${SECONDARY} ${SMALL_H}`}
							variant={CONTAINED}
							onClick={() => setModalType('password')}
						>
							Change password
						</Button>
					</div>
				</div>
			</div>

			<Modal
				isOpen={!!modalType}
				onClose={closeModal}
				component={
					<>
						{modalType === 'profile' ? (
							<ProfileFormModal onClose={closeModal} />
						) : null}
						{modalType === 'password' ? (
							<ChangePassword type="profile" onClose={closeModal} />
						) : null}
						{modalType === '2fa' ? (
							otpGenerate ? (
								<TwoFactorAuth
									onClose={closeModal}
									base32={otpGenerate.base32}
									otpAuthUrl={otpGenerate.otpauth_url}
								/>
							) : (
								<span className="loader" />
							)
						) : null}
					</>
				}
			/>
		</div>
	)
}

export default Profile
