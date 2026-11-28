import buttonStyles from 'constants/buttonSettings'
import React, { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { selectUser } from 'redux/user/selectors'
import { RoleEnumType, TeamRoleEnumType } from 'redux/user/types'
import { Button, Modal } from 'share'

import ProfileAvatar from 'components/ProfileAvatar'
import {
	hasCurrentSubscriptionItem,
	hasTeamUserRoles,
	SubscriptionItemEnumType,
} from 'utils/userUtils'
import CompanyProfileFormModal
	from 'components/CompanyProfileFormModal'
import CompanyApprovalFormModal
	from 'components/CompanyApprovalFormModal'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { Chip, CircularProgress } from '@mui/material'
import {
	getUserTeamDefaultApproversRequest, setCompanyProfileModalOpened,
} from 'redux/user/reducer'
import { getCustomerRecipientTitle } from 'utils/invoiceUtils'
import { useNavigate } from 'react-router'
import paths from 'navigation/paths'

import './index.scss'

const {
	CONTAINED,
	SECONDARY,
	SMALL_H,
} = buttonStyles

const CompanyProfile = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const {
		user,
		userTeamRoles,
		userTeamDefaultApprovers,
		isCompanyProfileModalOpened,
		isSetUserTeamDefaultApproversLoading,
		isSetUserTeamApprovalSettingsSuccess,
	} = useSelector(selectUser)

	const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false)

	const openApprovalModal = () => {
		setIsApprovalModalOpen(true)
	}

	const closeApprovalModal = () => {
		setIsApprovalModalOpen(false)
	}

	const openCompanyProfileModal = () => {
		dispatch(
			setCompanyProfileModalOpened({ isOpened: true })
		)
	}

	const closeCompanyProfileModal = () => {
		dispatch(
			setCompanyProfileModalOpened({ isOpened: false })
		)
	}

	useEffectOnce(() => {
		if (hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN])) {
			const isCompanyInfoComplete = !!user.team?.name

			if (!isCompanyInfoComplete) {
				openCompanyProfileModal()
			}
		}

		if (hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.APPROVALS)) {
			dispatch(
				getUserTeamDefaultApproversRequest()
			)
		}
	})

	useUpdateEffect(() => {
		if (isSetUserTeamApprovalSettingsSuccess) {
			dispatch(
				getUserTeamDefaultApproversRequest()
			)
		}
	}, [isSetUserTeamApprovalSettingsSuccess])

	useUpdateEffect(() => {
		if (hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.APPROVALS)) {
			dispatch(
				getUserTeamDefaultApproversRequest()
			)
		}
	}, [user.team?.id])

	useUpdateEffect(() => {
		navigate(paths.profile)
	}, [user.role])

	return (
		<div>
			<div className={`m-t ${hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.APPROVALS) ? '' : 'm-l m-r m-b width-half'}`}>
				<ProfileAvatar
					isTeam
				/>
			</div>

			<div className={`flex ${hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.MEMBERS) ? '' : 'm-b'}`}>
				<div className="width-half grey-box padding m-l m-t m-r-quarter">
					<div className="flex space-between align-items-center m-b">
						<p className="h4 text-bold">Company information</p>

						{hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN]) ? (
							<Button
								type="button"
								buttonStyle={`${SECONDARY} ${SMALL_H}`}
								variant={CONTAINED}
								onClick={openCompanyProfileModal}
							>
								Edit
							</Button>
						) : null}
					</div>
					<div className="m-b-half flex">
						<div className="w-196">Company legal name</div>
						<div className="text-bold text-ellipsis flex-1">
							{user.team?.name || 'n/a'}
						</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-196">Address</div>
						<div className="text-bold text-ellipsis flex-1">
							{user.team?.address || 'n/a'}
						</div>
					</div>
					<div className="m-b-half flex">
						<div className="w-196">Company Representative</div>
						<div className="text-bold text-ellipsis flex-1">
							{user.team?.representative || 'n/a'}
						</div>
					</div>
				</div>

				{hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.APPROVALS) ? (
					<div className="width-half grey-box padding m-l-quarter m-r m-t">
						<div className="flex space-between align-items-center m-b">
							<p className="h4 text-bold">Payment request review settings</p>

							{hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN]) ? (
								<Button
									type="button"
									buttonStyle={`${SECONDARY} ${SMALL_H}`}
									variant={CONTAINED}
									onClick={openApprovalModal}
									disabled={isSetUserTeamDefaultApproversLoading}
								>
									Edit
								</Button>
							) : null}
						</div>
						<div className="m-b-half flex">
							<div className="w-196">Reviews required</div>
							<div className="text-bold text-ellipsis flex-1">
								{user.team?.approvalsRequired ?? '0'}
							</div>
						</div>
						<div className="m-b-half flex align-items-center">
							<p className="w-196">Minimum amount for review in USD</p>
							<div className="text-bold text-ellipsis flex-1">
								&ge;&nbsp;{user.team?.approvalThreshold ?? '0'} $
							</div>
						</div>
						<div className="m-b-quarter">
							<div className="w-196">Default reviewers:</div>
						</div>
						<div className="flex flex-wrap">
							{isSetUserTeamDefaultApproversLoading ? (
									<CircularProgress
										color="primary"
										size={18}
										thickness={5}
									/>
								) :
								userTeamDefaultApprovers.length
									? userTeamDefaultApprovers.map(approver => (
										<Chip
											key={approver.id}
											variant="outlined"
											label={getCustomerRecipientTitle(
												approver,
												null,
												RoleEnumType.CONTRACTOR
											)}
											className="tag-chip tag-chip_correct"
										/>
									))
									: (
										<span className="text-bold">none</span>
									)}
						</div>
					</div>
				) : null}
			</div>

			<Modal
				isOpen={isApprovalModalOpen}
				onClose={closeApprovalModal}
				component={
					<CompanyApprovalFormModal onClose={closeApprovalModal} />
				}
			/>

			<Modal
				isOpen={isCompanyProfileModalOpened}
				onClose={closeCompanyProfileModal}
				component={
					<CompanyProfileFormModal onClose={closeCompanyProfileModal} />
				}
			/>
		</div>
	)
}

export default CompanyProfile
