import { INVITE_PROPS } from 'constants/localStorageKeys'
import paths from 'navigation/paths'
import InvoicesView from 'pages/invoices/components/invoices-view'
import React, { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { selectInvoice } from 'redux/invoice/selectors'
import { ProtocolEnumType } from 'redux/invoice/types'
import { onOpenNotification } from 'redux/notification/reducer'

import { selectUser } from 'redux/user/selectors'
import { IInviteProps, RoleEnumType } from 'redux/user/types'
import { joinUserRequest } from 'redux/userList/reducer'
import { selectUserList } from 'redux/userList/selectors'

import { Article } from 'share'

import { createInvoice } from 'utils/invoiceUtils'
import { getDefaultTokenByProtocol } from 'utils/wallets'

import './index.scss'

const Invoices = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const isNavigateToInvoice = useRef({ value: false })

	const { currentInvoice } = useSelector(selectInvoice)
	const { user } = useSelector(selectUser)

	const { isJoinUserSuccess, isJoinUserLoading } = useSelector(selectUserList)

	const [inviteStorage, setInviteStorage] = useState(
		localStorage.getItem(INVITE_PROPS)
	)

	useEffectOnce(() => {
		const { inviteCode, role }: IInviteProps = inviteStorage
			? JSON.parse(inviteStorage)
			: {}

		if (inviteStorage) {
			localStorage.removeItem(INVITE_PROPS)
		}

		if (inviteCode && role) {
			if (role === user.role) {
				dispatch(
					joinUserRequest({
						inviteCode,
						role,
					})
				)
			} else {
				dispatch(
					onOpenNotification({
						message: `You've opened invitation link for ${
							user.role === RoleEnumType.CONTRACTOR
								? RoleEnumType.COMPANY
								: RoleEnumType.CONTRACTOR
						}, but your current\nrole is ${
							user.role
						}.\nPlease change your role in profile settings and try again.`,
						notificationType: 'info',
					})
				)

				setInviteStorage(null)
			}
		}
	})

	useUpdateEffect(() => {
		if (!isJoinUserLoading) {
			if (isJoinUserSuccess) {
				const { inviteCode, protocol }: IInviteProps = inviteStorage
					? JSON.parse(inviteStorage)
					: {}

				if (protocol && inviteCode) {
					createInvoice(
						dispatch,
						getDefaultTokenByProtocol(protocol as ProtocolEnumType),
						user.role === RoleEnumType.COMPANY ? user.id : '',
						user.role === RoleEnumType.COMPANY ? inviteCode : user.id,
						user.role === RoleEnumType.COMPANY
							? user.team
							: {
									id: inviteCode,
							  },
						isNavigateToInvoice
					)
				}
			} else {
				setInviteStorage(null)
			}
		}
	}, [isJoinUserSuccess, isJoinUserLoading])

	useUpdateEffect(() => {
		if (currentInvoice?.id && isNavigateToInvoice.current.value) {
			navigate(paths.invoice.replace(':invoiceId', currentInvoice.id))
		}
	}, [currentInvoice])

	return inviteStorage ? (
		<span className="loader" />
	) : (
		<Article className="invoices">
			<InvoicesView />
		</Article>
	)
}

export default Invoices
