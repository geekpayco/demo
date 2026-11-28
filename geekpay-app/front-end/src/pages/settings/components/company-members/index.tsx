import SearchIcon from '@mui/icons-material/Search'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { RoleEnumType, TeamRoleEnumType } from 'redux/user/types'

import {
	Avatar,
	Button,
	CheckBox,
	H2,
	Input,
	Modal,
	Status,
	UserActionMenu,
} from 'share'
import Table from 'components/Table'
import InviteUser from 'components/InviteUser'

import { selectUser } from 'redux/user/selectors'
import { selectMemberList } from 'redux/memberList/selectors'
import {
	getMembersRequest,
	setInviteMemberModalOpened,
	triggerTeamMemberRoleRequest,
} from 'redux/memberList/reducer'

import buttonStyles from 'constants/buttonSettings'

import { getCustomerRecipientTitleAvatar } from 'utils/invoiceUtils'
import {
	hasTeamUserRoles,
	sendGtagEvent,
	stopPropagation,
} from 'utils/userUtils'
import { Badge, Dialog, DialogContent } from '@mui/material'
import ArticleHeader from 'components/ArticleHeader'

import './index.scss'

const { FULL_W, SECONDARY, PRIMARY, CONTAINED, MEDIUM_H, MARGIN_LEFT } =
	buttonStyles

const CompanyMembers = () => {
	const dispatch = useDispatch()

	const [searchName, setSearchName] = useState('')

	const {
		isLoading, memberList, memberRolesList,
		isInviteMemberSuccess, isInviteMemberModalOpened,
		isDeleteTeamMemberSuccess,
	} = useSelector(selectMemberList)
	const { user, userTeamRoles, isRevokeUserInviteSuccess } = useSelector(selectUser)

	const [users, setUsers] = useState(memberList)
	const [isConfirmationOpen, setIsConfirmationOpen] = useState(false)

	const tableHeaders = [
		{ id: 0, title: 'Member' },
		{ id: 1, title: 'Status' },
		{ id: 2, title: 'Invited' },
		{ id: 3, title: 'Admin' },
		{ id: 4, title: 'Reviewer' },
		{ id: 5, title: '' },
	]

	const setIsInviteModalOpen = (isOpened: boolean) => {
		dispatch(setInviteMemberModalOpened({ isOpened }))
	}

	const onConfirmationClose = () => {
		setIsConfirmationOpen(false)
	}

	const onConfirmationOpen = () => {
		setIsConfirmationOpen(true)
	}

	const triggerTeamRole = (role: TeamRoleEnumType, userId: string, isAdding: boolean) => {
		if (user.id === userId && role === TeamRoleEnumType.TEAM_ADMIN && !isAdding) {
			onConfirmationOpen()

			return
		}

		dispatch(
			triggerTeamMemberRoleRequest({
				role,
				userId,
				isAdding
			})
		)
	}

	const onRevokeConfirm = () => {
		dispatch(
			triggerTeamMemberRoleRequest({
				role: TeamRoleEnumType.TEAM_ADMIN,
				userId: user.id,
				isAdding: false,
			})
		)

		setIsConfirmationOpen(false)
	}

	useEffectOnce(() => {
		dispatch(getMembersRequest())
	})

	useUpdateEffect(() => {
		if (isRevokeUserInviteSuccess || isInviteMemberSuccess || isDeleteTeamMemberSuccess) {
			dispatch(getMembersRequest())

			if (isInviteMemberSuccess) {
				sendGtagEvent('company_invited_member')
			}
		}
	}, [isRevokeUserInviteSuccess, isInviteMemberSuccess, isDeleteTeamMemberSuccess])

	useEffect(() => {
		setUsers(memberList)
	}, [memberList])

	useLayoutEffect(() => {
		const filteredUsers = memberList?.filter(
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
		dispatch(getMembersRequest())
	}, [user.team?.id])

	return (
		<>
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
				Members&nbsp;
				<Badge
					badgeContent={users.length}
					showZero
					max={99}
				/>
			</ArticleHeader>

			{hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN]) ? (
				<div className="grey-box flex justify-end padding margin">
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
						variant={CONTAINED}
						onClick={() => setIsInviteModalOpen(true)}
					>
						Invite member
					</Button>
				</div>
			) : (
				<div className="margin" />
			)}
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
								className="table__row"
								key={myUser.id}
							>
								<td>
									{isMyUserRegistered ? (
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
									<CheckBox
										className="medium"
										checked={hasTeamUserRoles(memberRolesList[myUser.id], [TeamRoleEnumType.TEAM_ADMIN, TeamRoleEnumType.TEAM_OWNER])}
										onClick={(isChecked) => triggerTeamRole(TeamRoleEnumType.TEAM_ADMIN, myUser.id, isChecked)}
										disabled={!hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN])
											|| hasTeamUserRoles(memberRolesList[myUser.id], [TeamRoleEnumType.TEAM_OWNER])
										}
									/>
								</td>
								<td>
									<CheckBox
										className="medium"
										checked={hasTeamUserRoles(memberRolesList[myUser.id], [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER])}
										onClick={(isChecked) => triggerTeamRole(TeamRoleEnumType.TEAM_APPROVER, myUser.id, isChecked)}
										disabled={!hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN])
											|| hasTeamUserRoles(memberRolesList[myUser.id], [TeamRoleEnumType.TEAM_OWNER])
										}
									/>
								</td>
								<td>
									<div
										className="d-inline-block"
										aria-hidden
										onClick={stopPropagation}
									>
										{hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN])
										&& !hasTeamUserRoles(memberRolesList[myUser.id], [TeamRoleEnumType.TEAM_OWNER]) ? (
											<UserActionMenu
												myUser={myUser}
												isMemberList
											/>
										) : null}
									</div>
								</td>
							</tr>
						)
					})
				) : (
					<tr>
						<td colSpan={42} className="padding">
							<div className="flex flex-column justify-center align-items-center">
								<h3 className="text-medium">
									No members yet
								</h3>
							</div>
						</td>
					</tr>
				)}
			</Table>
			<Modal
				isOpen={isInviteMemberModalOpened}
				onClose={() => setIsInviteModalOpen(false)}
				component={(
					<InviteUser
						onClose={() => setIsInviteModalOpen(false)}
						isMemberMode
					/>
				)}
			/>

			<Dialog open={isConfirmationOpen} onClose={onConfirmationClose}>
				<DialogContent>
					<H2 className="m-b-half text-center">
						Confirm team role revocation
					</H2>
					<p className="text-medium text-dark text-center">
						Are you sure you want to revoke Team Admin role for your account?
					</p>

					<div className="flex flex-1 m-t">
						<Button
							onClick={onConfirmationClose}
							type="button"
							variant={CONTAINED}
							buttonStyle={`${FULL_W} ${SECONDARY} ${MEDIUM_H}`}
						>
							Cancel
						</Button>
						<Button
							onClick={onRevokeConfirm}
							type="button"
							variant={CONTAINED}
							buttonStyle={`${FULL_W} ${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
						>
							Revoke
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</>
	)
}


export default CompanyMembers
