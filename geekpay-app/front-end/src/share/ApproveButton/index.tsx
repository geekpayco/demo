import React from 'react'
import { useDispatch, useSelector } from 'react-redux'

import buttonSettings from 'constants/buttonSettings'
import { reviewInvoicesRequest } from 'redux/invoice/reducer'

import { Button } from 'share'
import { InvoiceReviewStatus } from 'redux/invoice/types'
import { selectInvoice } from 'redux/invoice/selectors'

const { SUCCESS, ROUNDED, SMALL_H, MARGIN_LEFT, CONTAINED } = buttonSettings

interface IApproveButtonRequired {
	children: React.ReactNode
	invoiceIds: string[]
}

interface IApproveButtonOptional {
	invoiceId?: string
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
	isApproved?: boolean
}

interface IApproveButton extends IApproveButtonRequired, IApproveButtonOptional {}

const ApproveButton: React.FC<IApproveButton> = ({
	children,
	invoiceIds,
	invoiceId,
	buttonStyle = `${SUCCESS} ${ROUNDED} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
	isApproved = false,
}) => {
	const dispatch = useDispatch()

	const { isReviewInvoicesLoading, currentReviewInvoiceIds } = useSelector(selectInvoice)

	const onClick = () => {
		dispatch(
			reviewInvoicesRequest({
				invoiceIds,
				status: isApproved ? InvoiceReviewStatus.AWAITING : InvoiceReviewStatus.APPROVED
			})
		)
	}

	return (
		<Button
			type="button"
			buttonStyle={`${buttonStyle} ${isApproved ? 'active' : ''}`}
			variant={variant}
			onClick={onClick}
			disabled={invoiceIds.length === 0 || (invoiceId && currentReviewInvoiceIds.includes(invoiceId) && isReviewInvoicesLoading) || (!invoiceId && isReviewInvoicesLoading)}
		>
			{children}
		</Button>
	)
}

export default React.memo(ApproveButton)
