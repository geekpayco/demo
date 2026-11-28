import { Clear } from '@mui/icons-material'
import { IconButton } from '@mui/material'
import CompanyInformationRequired from 'components/CompanyInformationRequired'
import app_config from 'config/app_config'

import buttonStyles from 'constants/buttonSettings'
import paths from 'navigation/paths'
import React, { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useUpdateEffect } from 'react-use'
import { onOpenNotification } from 'redux/notification/reducer'
import { selectUser } from 'redux/user/selectors'
import { RoleEnumType } from 'redux/user/types'

import { inviteUsersRequest } from 'redux/userList/reducer'
import { selectUserList } from 'redux/userList/selectors'

import { ToggleGroupButton, Button, H2, TextCopy } from 'share'
import { blockchainListShort } from 'utils/wallets'

import { inviteMembersRequest } from 'redux/memberList/reducer'
import { selectMemberList } from 'redux/memberList/selectors'
import { USER_PROTOCOL } from 'constants/localStorageKeys'
import EmailInput, { IEmailInputHandle } from './EmailInput'

import './index.scss'

const { PRIMARY, MEDIUM_W, MEDIUM_H, CONTAINED, MARGIN_LEFT } =
	buttonStyles

interface IInviteUserRequired {
	onClose: () => void
}

interface IInviteUserOptional {
	isMemberMode?: boolean
}

interface IInviteUser extends IInviteUserRequired, IInviteUserOptional {}

const InviteUser: React.FC<IInviteUser> = ({
	onClose,
	isMemberMode = false
}) => {
	const dispatch = useDispatch()

	const { isInviteUserLoading, isInviteUserSuccess } =
		useSelector(selectUserList)
	const { isInviteMemberLoading, isInviteMemberSuccess } =
		useSelector(selectMemberList)
	const { user } = useSelector(selectUser)

	const emails = useRef<{ contractors: string[] }>({ contractors: [] })
	const emailInput = useRef<IEmailInputHandle>(null)
	const [isButtonDisabled, setIsButtonDisabled] = useState(true)
	const [protocol, setProtocol] = useState<string>(
		localStorage.getItem(USER_PROTOCOL) ?? user.protocol
	)
	const addEmails = (emailsArray: string[]) => {
		emails.current.contractors = emailsArray
	}

	const onSendEmails = () => {
		flushSync(() => {
			if (emailInput.current) {
				emailInput.current.onSubmit()
			}
		})

		if (emails.current.contractors.length) {
			dispatch(
				(isMemberMode ? inviteMembersRequest : inviteUsersRequest)({
					emails: emails.current.contractors.map((email) => email.slice(0, -2)),
					protocol,
				})
			)
		} else {
			dispatch(
				onOpenNotification({
					message: 'Please provide at least one email',
					notificationType: 'info',
				})
			)
		}
	}

	const onChange = (event: React.MouseEvent<HTMLElement>, value: string) => {
		if (value) {
			setProtocol(value)
		}
	}

	useUpdateEffect(() => {
		if (isInviteUserSuccess) {
			onClose()
		}
	}, [isInviteUserSuccess])

	useUpdateEffect(() => {
		if (isInviteMemberSuccess) {
			onClose()
		}
	}, [isInviteMemberSuccess])

	return (
		<div className="invite-contractor">
			<IconButton onClick={onClose} className="close">
				<Clear fontSize="large" />
			</IconButton>

			{user.team?.name || user.role === RoleEnumType.CONTRACTOR ? (
				<div className="">
						<H2 className="flex m-b">
							Invite{' '}
							{isMemberMode ?
								'member'
								: user.role === RoleEnumType.COMPANY
									? 'contractor'
									: 'client'
							}
						</H2>

						{isMemberMode ? null : (
							<ToggleGroupButton
								label={`Default blockchain for invited ${
									user.role === RoleEnumType.COMPANY ? 'contractor' : 'client'
								}`}
								className="text-medium m-b-half"
								value={protocol}
								onChange={onChange}
								groupList={blockchainListShort}
							/>
						)}

						<p className="m-t text-medium">Invite by email</p>
						<EmailInput
							ref={emailInput}
							addEmails={addEmails}
							setIsButtonDisabled={setIsButtonDisabled}
						/>

						<div className="flex justify-end m-t">
							<Button
								type="button"
								buttonStyle={`${PRIMARY} ${MEDIUM_W} ${MEDIUM_H} ${MARGIN_LEFT}`}
								variant={CONTAINED}
								onClick={onSendEmails}
								disabled={isButtonDisabled || isInviteUserLoading || isInviteMemberLoading}
							>
								Invite
							</Button>
						</div>

						{isMemberMode ? null : (
							<>
								<p className="m-t text-medium">Or copy sharable link below</p>
								<p className="m-t-half">
									<TextCopy
										text={`${app_config.env.REACT_APP_BASE_URL}${paths.link
											.replace(
												':role',
												user.role === RoleEnumType.COMPANY
													? RoleEnumType.CONTRACTOR
													: RoleEnumType.COMPANY
											)
											.replace(':protocol', protocol)
											.replace(
												':inviteCode',
												encodeURIComponent(
													user.role === RoleEnumType.COMPANY
														? // @ts-ignore
														user.team.id
														: user.id
												)
											)}`}
										className="text-small text-break text-semi-bold text-dark-grey"
										notificationMessage="Link copied"
										shorten={false}
									/>
								</p>
							</>
						)}
					</div>
			) : (
				<CompanyInformationRequired onClose={onClose} />
			)}
			{isInviteUserLoading || isInviteMemberLoading ? <span className="loader" /> : null}
		</div>
	)
}

export default InviteUser
