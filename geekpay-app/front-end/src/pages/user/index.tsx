import { ArrowBack } from '@mui/icons-material'
import { IconButton } from '@mui/material'
import ArticleHeader from 'components/ArticleHeader'
import buttonSettings from 'constants/buttonSettings'

import paths from 'navigation/paths'
import InvoicesView from 'pages/invoices/components/invoices-view'
import React, { useEffect, useRef } from 'react'

import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router'
import { getMyUserRequest } from 'redux/myUser/reducer'
import { selectMyUser } from 'redux/myUser/selectors'
import { selectInvoice } from 'redux/invoice/selectors'
import { selectUser } from 'redux/user/selectors'
import { setInvoicesFirstLoading } from 'redux/invoices/reducer'
import { RoleEnumType } from 'redux/user/types'
import { Article, Avatar, Button, Status, UserActionMenu } from 'share'

import {
	createInvoice,
	getCustomerRecipientTitleAvatar,
} from 'utils/invoiceUtils'
import { getDefaultTokenByProtocol } from 'utils/wallets'
import { useUpdateEffect } from 'react-use'

const { PRIMARY, CONTAINED, MEDIUM_H, ROUNDED, MARGIN_LEFT } = buttonSettings

const User: React.FC = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const { teamRoleId } = useParams()

	const { user, isRevokeUserInviteSuccess } = useSelector(selectUser)
	const {
		myUser,
		isMyUserLoading,
		isDeleteMyUserSuccess
	} = useSelector(selectMyUser)
	const { currentInvoice } = useSelector(selectInvoice)

	const isNavigateToInvoice = useRef({ value: false })

	const { title, avatar } = getCustomerRecipientTitleAvatar(
		myUser,
		myUser.team,
		user.role === RoleEnumType.COMPANY
			? RoleEnumType.CONTRACTOR
			: RoleEnumType.COMPANY
	)

	const onGoBack = () => {
		navigate(
			user.role === RoleEnumType.COMPANY ? paths.contractors : paths.clients
		)
	}

	if (!teamRoleId) {
		onGoBack()
	}

	useEffect(() => {
		dispatch(setInvoicesFirstLoading())
		dispatch(getMyUserRequest({ id: teamRoleId as string }))
	}, [teamRoleId])

	useUpdateEffect(() => {
		if (isDeleteMyUserSuccess || isRevokeUserInviteSuccess) {
			onGoBack()
		}
	}, [isDeleteMyUserSuccess, isRevokeUserInviteSuccess])

	useEffect(() => {
		if (currentInvoice?.id && isNavigateToInvoice.current.value)
			navigate(paths.invoice.replace(':invoiceId', currentInvoice.id))
	}, [currentInvoice])

	useUpdateEffect(() => {
		onGoBack()
	}, [user.role, user.team?.id])

	return (
		<Article>
			{isMyUserLoading || !myUser.id ? (
				<span className="loader" />
			) : (
				<>
					<ArticleHeader classNameH2="h2 article__h2">
						<IconButton onClick={onGoBack} className="article__header__back">
							<ArrowBack className="article__header__back-arrow" />
						</IconButton>
						{myUser.name ? (
							<div className="flex align-items-center">
								<Avatar name={title} avatar={avatar} />
								<p className="m-l-half text-ellipsis max-width-150">
									<span className="text-semi-bold">{title}</span>
									<br />
									<span className="text-small text-dark-grey">
										{myUser.email}
									</span>
								</p>
							</div>
						) : (
							<span className="text-semi-bold">{myUser.email}</span>
						)}
						<Status
							className="text-small text-semi-bold m-l-half"
							status={myUser.name ? 'paid' : 'readyToPay'}
							title={myUser.name ? 'Active' : 'Pending invitation'}
						/>
						<div className="top-buttons">
							<Button
								type="button"
								buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
								variant={CONTAINED}
								onClick={() =>
									createInvoice(
										dispatch,
										getDefaultTokenByProtocol(myUser.protocol),
										user.role === RoleEnumType.COMPANY ? user.id : myUser.id,
										user.role === RoleEnumType.COMPANY ? myUser.id : user.id,
										user.role === RoleEnumType.COMPANY
											? user.team
											: myUser.team,
										isNavigateToInvoice,
										true,
									)
								}
							>
								New payment request
							</Button>
						</div>
						<UserActionMenu
							myUser={myUser}
							className={`${ROUNDED} ${MEDIUM_H} ${MARGIN_LEFT}`}
						/>
					</ArticleHeader>

					<InvoicesView filterByMyUser={
						user.role === RoleEnumType.CONTRACTOR
							? myUser.team.id
							: myUser.id
					} />
				</>
			)}
		</Article>
	)
}

export default User
