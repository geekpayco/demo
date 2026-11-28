import SearchIcon from '@mui/icons-material/Search'
import ArticleHeader from 'components/ArticleHeader'
import paths from 'navigation/paths'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { selectInvoice } from 'redux/invoice/selectors'
import { RoleEnumType } from 'redux/user/types'

import {
	Article,
	Avatar,
	Button, ButtonIconOptional,
	Input,
	Modal,
	Status,
	UserActionMenu,
} from 'share'
import Table from 'components/Table'
import InviteUser from 'components/InviteUser'

import { selectUser } from 'redux/user/selectors'
import { selectUserList } from 'redux/userList/selectors'
import { selectMyUser } from 'redux/myUser/selectors'
import {
	getUsersRequest,
	setInviteUserModalOpened,
} from 'redux/userList/reducer'

import buttonStyles from 'constants/buttonSettings'

import {
	createInvoice,
	getCustomerRecipientTitleAvatar,
} from 'utils/invoiceUtils'
import { sendGtagEvent, stopPropagation } from 'utils/userUtils'
import { Badge } from '@mui/material'
import { getDefaultTokenByProtocol } from 'utils/wallets'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'

const { PRIMARY, CONTAINED, SMALL_H, MEDIUM_H, MARGIN_LEFT } =
	buttonStyles

const Users = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const { pathname } = useLocation()

	const [searchName, setSearchName] = useState('')

	const { isLoading, userList, isInviteUserSuccess, isInviteUserModalOpened } =
		useSelector(selectUserList)
	const { user, isRevokeUserInviteSuccess } = useSelector(selectUser)
	const { isDeleteMyUserSuccess } = useSelector(selectMyUser)
	const { currentInvoice } = useSelector(selectInvoice)

	const [users, setUsers] = useState(userList)

	const isNavigateToInvoice = useRef({ value: false })

	const tableHeaders = [
		{
			id: 0,
			title: user.role === RoleEnumType.COMPANY ? 'Contractor' : 'Client',
		},
		{ id: 1, title: 'Status' },
		{ id: 3, title: 'Invited' },
		{ id: 4, title: '' },
	]

	const setIsInviteModalOpen = (isOpened: boolean) => {
		dispatch(setInviteUserModalOpened({ isOpened }))
	}

	useEffectOnce(() => {
		dispatch(getUsersRequest())
	})

	useUpdateEffect(() => {
		if (isRevokeUserInviteSuccess
			|| isInviteUserSuccess
			|| isDeleteMyUserSuccess
		) {
			dispatch(getUsersRequest())
		}
	}, [
		isRevokeUserInviteSuccess,
		isInviteUserSuccess,
		isDeleteMyUserSuccess
	])

	useEffect(() => {
		if (currentInvoice?.id && isNavigateToInvoice.current.value)
			navigate(paths.invoice.replace(':invoiceId', currentInvoice.id))
	}, [currentInvoice])

	useEffect(() => {
		setUsers(userList)
	}, [userList])

	useEffect(() => {
		if (user.role === RoleEnumType.COMPANY
			&& isInviteUserSuccess
		) {
			sendGtagEvent('company_invited_contractor')
		}
	}, [isInviteUserSuccess])

	useLayoutEffect(() => {
		const filteredUsers = userList?.filter(
			(myUser) => {
				const filterBy = searchName.toLowerCase()

				return myUser.name?.toLowerCase().includes(filterBy) ||
					myUser.surname?.toLowerCase().includes(filterBy) ||
					myUser.email.toLowerCase().includes(filterBy)
			}
		)

		setUsers(filteredUsers)
	}, [searchName])

	useUpdateEffect(() => {
		const correctPath = user.role === RoleEnumType.COMPANY
			? paths.contractors
			: paths.clients

		dispatch(getUsersRequest())

		if (pathname !== correctPath) {
			navigate(correctPath, { replace: true })
		}
	}, [user.role, user.team?.id])

	return (
		<Article>
			<ArticleHeader
				customFilter={
					<Input
						label={
							<>
								<SearchIcon fontSize="small" />
								Search
							</>
						}
						value={searchName}
						onChange={setSearchName}
						className="table__searcher"
					/>
				}
			>
				{user.role === RoleEnumType.COMPANY ? 'Contractors' : 'Clients'}&nbsp;
				<Badge
					badgeContent={users.length}
					showZero
					max={99}
				/>
			</ArticleHeader>
			{!isLoading && users.length ? (
				<div className="grey-box flex justify-end padding margin">
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
						variant={CONTAINED}
						onClick={() => setIsInviteModalOpen(true)}
					>
						Invite{' '}
						{user.role === RoleEnumType.COMPANY ? 'contractor' : 'client'}
					</Button>
				</div>
			) : null}
			<Table variant="users-table" tableHeadList={tableHeaders}>
				{isLoading ? (
					<tr>
						<td colSpan={42}>
							<span className="article-loader" />
						</td>
					</tr>
				) : users.length ? (
					users.map((myUser) => {
						const isMyUserRegistered = !!myUser.name
						const { title, avatar } = getCustomerRecipientTitleAvatar(
							myUser,
							myUser.team,
							user.role === RoleEnumType.COMPANY
								? RoleEnumType.CONTRACTOR
								: RoleEnumType.COMPANY
						)

						return (
							<tr
								className="table__row cursor-pointer"
								key={myUser.id}
								onClick={() =>
									navigate(
										(user.role === RoleEnumType.COMPANY
											? paths.contractor
											: paths.client
										).replace(':teamRoleId', myUser.team_role_id)
									)
								}
							>
								<td>
									{isMyUserRegistered ? (
										<div className="flex align-items-center">
											<Avatar name={title} avatar={avatar} />
											<p className="m-l-half">
												<ButtonIconOptional
													Icon={ArrowForwardIcon}
												>
													<span className="text-semi-bold text-ellipsis max-width-150">
														{title}
													</span>
												</ButtonIconOptional>
												<br />
												<span className="text-small text-dark-grey text-ellipsis max-width-150">
													{myUser.email}
												</span>
											</p>
										</div>
									) : (
										<ButtonIconOptional
											Icon={ArrowForwardIcon}
										>
											<span className="text-semi-bold">{myUser.email}</span>
										</ButtonIconOptional>
									)}
								</td>
								<td>
									<Status
										className="text-small text-semi-bold"
										status={isMyUserRegistered ? 'paid' : 'readyToPay'}
										title={isMyUserRegistered ? 'Active' : 'Pending invitation'}
									/>
								</td>
								<td>
									{new Date(Date.parse(myUser.created_at)).toLocaleDateString(
										undefined,
										{
											day: 'numeric',
											month: 'short',
											year: 'numeric',
										}
									)}
								</td>
								<td>
									<div
										className="d-inline-block"
										aria-hidden
										onClick={stopPropagation}
									>
										<Button
											type="button"
											buttonStyle={`${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`}
											variant={CONTAINED}
											onClick={() =>
												createInvoice(
													dispatch,
													getDefaultTokenByProtocol(myUser.protocol),
													user.role === RoleEnumType.COMPANY
														? user.id
														: myUser.id,
													user.role === RoleEnumType.COMPANY
														? myUser.id
														: user.id,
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
										<UserActionMenu myUser={myUser} />
									</div>
								</td>
							</tr>
						)
					})
				) : (
					<tr>
						<td colSpan={42} className="padding">
							<div className="flex flex-column justify-center align-items-center">
								<h3 className="text-medium m-b-half">
									No{' '}
									{user.role === RoleEnumType.COMPANY
										? 'contractors'
										: 'clients'}{' '}
									yet
								</h3>

								<Button
									onClick={() => setIsInviteModalOpen(true)}
									type="button"
									buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
									variant={CONTAINED}
								>
									Invite{' '}
									{user.role === RoleEnumType.COMPANY ? 'contractor' : 'client'}
								</Button>
							</div>
						</td>
					</tr>
				)}
			</Table>
			<Modal
				isOpen={isInviteUserModalOpened}
				onClose={() => setIsInviteModalOpen(false)}
				component={<InviteUser onClose={() => setIsInviteModalOpen(false)} />}
			/>
		</Article>
	)
}

export default Users
