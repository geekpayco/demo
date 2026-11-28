import {
	Autocomplete,
	Chip, FormControl, FormControlLabel, FormLabel, IconButton, Radio, RadioGroup,
	TextField,
} from '@mui/material'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Clear, Info } from '@mui/icons-material'
import { selectUser } from 'redux/user/selectors'

import { Button, H2, HelperText, Input } from 'share'

import buttonStyles from 'constants/buttonSettings'

import match from 'autosuggest-highlight/match'
import parse from 'autosuggest-highlight/parse'
import {
	ITeamRoleUser,
	RoleEnumType,
	TeamRoleEnumType,
} from 'redux/user/types'
import { getCustomerRecipientTitle } from 'utils/invoiceUtils'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import {
	getMembersWithoutLoadingRequest,
} from 'redux/memberList/reducer'
import { selectMemberList } from 'redux/memberList/selectors'
import { hasTeamUserRoles } from 'utils/userUtils'
import { setUserTeamApprovalSettingsRequest } from 'redux/user/reducer'

import './index.scss'

const { PRIMARY, SECONDARY, MEDIUM_H, FULL_W, CONTAINED, MARGIN_LEFT } =
	buttonStyles

interface ICompanyApprovalFormModal {
	onClose: () => void
}

const CompanyApprovalFormModal: React.FC<ICompanyApprovalFormModal> = ({ onClose }) => {
	const dispatch = useDispatch()

	const {
		isSetUserTeamApprovalSettingsLoading,
		isSetUserTeamApprovalSettingsSuccess,
		userTeamDefaultApprovers,
		user,
	} = useSelector(selectUser)
	const { isLoading, memberList } = useSelector(selectMemberList)

	const [defaultApprovers, setDefaultApprovers] = useState<ITeamRoleUser[]>(userTeamDefaultApprovers)
	const [approvalThreshold, setApprovalThreshold] = useState<string>(user.team?.approvalThreshold ?? '0')
	const [approvalsRequired, setApprovalsRequired] = useState<string>(user.team?.approvalsRequired ?? '0')
	const [reviewCondition, setReviewCondition] = useState<string>(approvalsRequired ? 'on' : 'off')
	const [showApprovalsCountError, setShowApprovalsCountError] = useState<boolean>(false)

	const memberListOptions = memberList.filter(member => hasTeamUserRoles(
		member.team?.roles ?? [],
		[TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER]
	))

	const changeReviewCondition = (event: React.ChangeEvent<HTMLInputElement>, value: string) => {
		setReviewCondition(value)
	}

	const onSave = () => {
		dispatch(
			setUserTeamApprovalSettingsRequest({
				approvers: defaultApprovers.map(approver => approver.id),
				approvalsRequired: reviewCondition === 'off'
					? 0
					: approvalsRequired,
				approvalThreshold,
			})
		)
	}

	useEffectOnce(() => {
		dispatch(getMembersWithoutLoadingRequest())
	})

	useEffect(() => {
		if (!isLoading) {
			setShowApprovalsCountError(Number(approvalsRequired) > memberListOptions.length)
		}
	}, [approvalsRequired, isLoading])

	useUpdateEffect(() => {
		if (isSetUserTeamApprovalSettingsSuccess) {
			onClose()
		}
	}, [isSetUserTeamApprovalSettingsSuccess])

	return (
		<>
			<H2 className="flex align-items-center text-semi-bold justify-center">
				Edit payment request review settings
				<IconButton
					onClick={onClose}
					className="close"
				>
					<Clear fontSize="large" />
				</IconButton>
			</H2>

			<div className="form__wrapper-inputs m-b">
				<div className="grey-box flex-1 padding m-b-half">
					<p>
						Define when review is required and who will do the review.
					</p>
				</div>

				<FormControl>
					<FormLabel>
						<span className="text-dark text-bold">
							Decide when payment request review is required:
						</span>
					</FormLabel>
					<RadioGroup
						value={reviewCondition}
						onChange={changeReviewCondition}
					>
						<FormControlLabel
							value="off"
							control={<Radio size="medium" />}
							className="m-t-half"
							label={
							<span className={reviewCondition === 'off' ? 'text-bold' : ''}>
								Never
								<br/>
								<span className="text-small">Payment request review is never required</span>
							</span>
						} />
						<FormControlLabel
							value="on"
							control={<Radio size="medium" />}
							className="m-t-half"
							label={
							<span className={reviewCondition === 'on' ? 'text-bold' : ''}>
								Sometimes
								<br/>
								<span className="text-small">Payment request review required when defined requirements are met</span>
							</span>
						} />
					</RadioGroup>
				</FormControl>

				{reviewCondition === 'on' ? (
					<div className="grey-box flex-1 padding m-t-half m-b-half invoice-review-settings">
						Requests created with amount bigger or equal to&nbsp;
						<Input
							className="inline-input"
							value={approvalThreshold}
							onChange={setApprovalThreshold}
							pattern={/^(0?|([1-9]+[0-9]*(\.\d{0,2})?)|(0\.\d{0,2}))$/g}
							inputProps={{
								title: 'Threshold decimal',
								inputMode: 'decimal',
							}}
						/>
						<span className="text-bold">$</span>
						<br/>
						will require at least&nbsp;
						<Input
							className="inline-input"
							value={approvalsRequired || ''}
							onChange={setApprovalsRequired}
							pattern={/^([1-9]+[0-9]*)$/g}
							inputProps={{
								title: 'Quantity number',
								inputMode: 'numeric',
							}}
						/>
						&nbsp;reviews.

						<div className="position-relative">
							<HelperText
								className={`approvals-required-error text-small text-bold ${showApprovalsCountError ? '' : 'invisible'}`}>
								Reviews required is more then reviewers in the team
							</HelperText>
						</div>

						<p className="text-semi-bold m-t">
							Following team members will be set as default reviewers for suitable payment requests:
						</p>
						<Autocomplete
							value={defaultApprovers}
							multiple
							filterSelectedOptions
							options={memberListOptions}
							loading={isLoading}
							onChange={(event: any, newValue: ITeamRoleUser[]) => {
								setDefaultApprovers(newValue)
							}}
							getOptionLabel={(myUser) =>
								getCustomerRecipientTitle(
									myUser,
									null,
									RoleEnumType.CONTRACTOR,
								)
							}
							isOptionEqualToValue={(approver, value) => approver.id === value.id}
							renderValue={(items: ITeamRoleUser[], getItemProps) =>
								items.map((myUser, index) => {
									const label = getCustomerRecipientTitle(
										myUser,
										null,
										RoleEnumType.CONTRACTOR,
									)

									return (
										<Chip
											{...getItemProps({ index })}
											variant="outlined"
											label={label}
											className="tag-chip tag-chip_correct"
											deleteIcon={<Clear fontSize="small"/>}
										/>
									)
								})
							}
							renderInput={(params) => (
								<TextField
									{...params}
									variant="standard"
								/>
							)}
							renderOption={(props, option, { inputValue }) => {
								const label = getCustomerRecipientTitle(
									option,
									option.team,
									RoleEnumType.CONTRACTOR,
								)
								const matches = match(label, inputValue, {
									insideWords: true,
								})
								const parts = parse(label, matches)

								return (
									<li {...props} key={option.id}>
										<div>
											{parts.map((part, index) => (
												<span
													key={part.text + index.toString()}
													className={`${part.highlight ? 'text-bold' : ''}`}
												>
											{part.text}
										</span>
											))}
										</div>
									</li>
								)
							}}
						/>

						<div className="flex text-small m-t-quarter text-dark-grey align-items-center">
							<Info fontSize="inherit" />
							<span className="text-small">&nbsp;You can assign reviewers in team management section</span>
						</div>
					</div>
				) : null}
			</div>

			<div className="form__buttons">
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
					onClick={onSave}
					disabled={isSetUserTeamApprovalSettingsLoading || showApprovalsCountError || isLoading}
				>
					Save
				</Button>
			</div>

			{isSetUserTeamApprovalSettingsLoading ? <span className="loader" /> : null}
		</>
	)
}

export default CompanyApprovalFormModal
