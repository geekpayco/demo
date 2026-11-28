import React from 'react'

import { Section, Status } from 'share'
import { useSelector } from 'react-redux'
import { selectInvoice } from 'redux/invoice/selectors'
import { IInvoiceChangelog, InvoiceReviewStatus } from 'redux/invoice/types'
import {
	AccessTime,
	Cancel,
	CheckCircle,
	RadioButtonChecked, RadioButtonUnchecked,
} from '@mui/icons-material'
import { CircularProgress } from '@mui/material'
import { getCustomerRecipientTitle } from 'utils/invoiceUtils'
import { RoleEnumType } from 'redux/user/types'
import { selectUser } from 'redux/user/selectors'
import {
	PENDING_INVOICE_COMPANY_MSG,
	PENDING_INVOICE_CONTRACTOR_MSG,
} from 'utils/userUtils'

import './index.scss'

const InvoiceChangelog: React.FC = () => {
	const {
		currentInvoice,
		currentInvoiceChangelogs,
		isInvoiceChangelogsLoading,
	} = useSelector(selectInvoice)
	const { user } = useSelector(selectUser)

	const getInvoiceChangelogTitle = (changelog: IInvoiceChangelog) => {
		if (changelog.reviewStatus) {
			switch (changelog.reviewStatus) {
				case InvoiceReviewStatus.AWAITING:
					return 'review revoked'
				default:
					return changelog.reviewStatus
			}
		}

		return `${changelog.type}`
	}

	return (
		<Section className="right-bars__bar changelog m-b">
			<p className={`flex align-items-center ${isInvoiceChangelogsLoading ? 'p-b' : ''}`}>
				<AccessTime
					shapeRendering="geometricPrecision"
					className="text-semi-dark m-r-quarter"
				/>
				Change log
				{isInvoiceChangelogsLoading ? (
					<CircularProgress
						className="m-l-half"
						color="primary"
						size={14}
						thickness={5}
					/>
				) : null}
			</p>
			{!isInvoiceChangelogsLoading ?
				currentInvoiceChangelogs.length ? (
						<div className="changelog-items-container">
							{currentInvoiceChangelogs.map(changelog => (
								<div className="changelog-item flex p-b position-relative" key={changelog.created_at}>
									<div className="changelog-status-left">
										{changelog.reviewStatus ? (
											<>
												{changelog.reviewStatus === InvoiceReviewStatus.APPROVED ? (
													<CheckCircle
														shapeRendering="geometricPrecision"
														className="success-gradient"
													/>
												) : null}
												{changelog.reviewStatus === InvoiceReviewStatus.REJECTED ? (
													<Cancel
														shapeRendering="geometricPrecision"
														className="danger-gradient"
													/>
												) : null}
												{changelog.reviewStatus === InvoiceReviewStatus.AWAITING ? (
													<RadioButtonUnchecked
														shapeRendering="geometricPrecision"
														className="text-semi-dark"
													/>
												) : null}
											</>
										) : (
											<RadioButtonChecked
												shapeRendering="geometricPrecision"
												className="text-semi-dark"
											/>
										)}
									</div>
									<div className="flex-1 changelog-item-content">
										<div className="flex space-between align-items-start">
											<p className="text-small text-semi-bold text-dark">
												Request {getInvoiceChangelogTitle(changelog)}
											</p>
											<Status
												status={changelog.status}
												className="text-small text-semi-bold"
												hidePendingTooltip
											/>
										</div>
										<div className="flex space-between align-items-start">
											<p className="text-small text-dark-grey text-ellipsis width-half">
												by {getCustomerRecipientTitle(
													changelog.user,
													currentInvoice.team,
												user.role === RoleEnumType.COMPANY || user.id === changelog.user.id
													? RoleEnumType.CONTRACTOR
													: RoleEnumType.COMPANY
											)}
											</p>
											<p className="text-small text-dark-grey">
												{new Date(
													Date.parse(changelog.created_at)
												).toLocaleDateString(undefined, {
													day: 'numeric',
													month: 'short',
													year: 'numeric',
													hour: '2-digit',
													minute: '2-digit',
													hour12: false
												})}
											</p>
										</div>
										{changelog.status === 'pending' ? (
											<p className="text-small">
												&#8220;{user.role === RoleEnumType.CONTRACTOR
												? PENDING_INVOICE_CONTRACTOR_MSG
												: PENDING_INVOICE_COMPANY_MSG
											}&#8221;
											</p>
										) : changelog.comment ? (
											<p className="text-small">
												&#8220;{changelog.comment}&#8221;
											</p>
										) : null}
									</div>
								</div>
							))}
						</div>
					) : (
					<div className="changelog-items-container p-b-half">
						<div className="changelog-item flex position-relative">
							<div className="changelog-status-left">
								<RadioButtonChecked
									shapeRendering="geometricPrecision"
									className="text-semi-dark"
								/>
							</div>
							<div className="flex-1 changelog-item-content">
								<div className="flex space-between align-items-start">
									<p className="text-small text-semi-bold text-dark">
										Request created
									</p>
									<Status status="draft" className="text-small text-semi-bold" />
								</div>
								<div className="flex space-between align-items-start">
									<p className="text-small text-dark-grey text-ellipsis width-half">
										by {getCustomerRecipientTitle(
										currentInvoice?.author === currentInvoice.sender?.id
											? currentInvoice.sender
											: currentInvoice.receiver,
										currentInvoice.team,
										user.role === RoleEnumType.COMPANY || currentInvoice?.author !== currentInvoice.sender?.id
											? RoleEnumType.CONTRACTOR
											: RoleEnumType.COMPANY
									)}
									</p>
									<p className="text-small text-dark-grey">
										{currentInvoice.created_at
											? new Date(
												Date.parse(currentInvoice.created_at)
											).toLocaleDateString(undefined, {
												day: 'numeric',
												month: 'short',
												year: 'numeric',
												hour: '2-digit',
												minute: '2-digit',
												hour12: false
											}) : ''}
									</p>
								</div>
							</div>
						</div>
					</div>
				) : null}
		</Section>
	)
}

export default InvoiceChangelog
