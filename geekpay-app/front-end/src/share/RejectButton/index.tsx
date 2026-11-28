import React, { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import buttonSettings from 'constants/buttonSettings'
import { reviewInvoicesRequest } from 'redux/invoice/reducer'

import { Button, H2, Input, Modal } from 'share'
import { IconButton } from '@mui/material'
import { Clear } from '@mui/icons-material'
import { InvoiceReviewStatus } from 'redux/invoice/types'
import { selectInvoice } from 'redux/invoice/selectors'

const {
	DANGER,
	SMALL_H,
	SECONDARY,
	MEDIUM_H,
	FULL_W,
	CONTAINED,
	MARGIN_LEFT,
	ROUNDED,
} = buttonSettings

interface IRejectButtonRequired {
	children: React.ReactNode
	invoiceIds: string[]
}

interface IRejectButtonOptional {
	invoiceId?: string
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
	isRejected?: boolean
}

interface IRejectButton extends IRejectButtonRequired, IRejectButtonOptional {}

const RejectButton: React.FC<IRejectButton> = ({
	children,
	invoiceIds,
	invoiceId,
	buttonStyle = `${DANGER} ${ROUNDED} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
	isRejected = false,
}) => {
	const dispatch = useDispatch()

	const [comment, setComment] = useState<string>('')
	const [isModalOpen, setIsModalOpen] = useState<boolean>(false)

	const { isReviewInvoicesLoading, currentReviewInvoiceIds } = useSelector(selectInvoice)

	const openModal = () => setIsModalOpen(true)
	const closeModal = () => setIsModalOpen(false)

	const onClick = () => {
		dispatch(
			reviewInvoicesRequest({
				invoiceIds,
				comment,
				status: isRejected ? InvoiceReviewStatus.AWAITING : InvoiceReviewStatus.REJECTED,
			})
		)

		closeModal()
		setComment('')
	}

	return (
		<>
			<Button
				type="button"
				buttonStyle={`${buttonStyle} ${isRejected ? 'active' : ''}`}
				variant={variant}
				onClick={isRejected ? onClick : openModal}
				disabled={invoiceIds.length === 0 || (invoiceId && currentReviewInvoiceIds.includes(invoiceId) && isReviewInvoicesLoading) || (!invoiceId && isReviewInvoicesLoading)}
			>
				{children}
			</Button>

			<Modal
				isOpen={isModalOpen}
				onClose={closeModal}
				component={
					<>
						<H2 className="flex align-items-center text-semi-bold justify-center">
							Reject invoice
							<IconButton
								onClick={closeModal}
								className="close"
							>
								<Clear fontSize="large" />
							</IconButton>
						</H2>

						<div className="form__wrapper-inputs">
							<Input value={comment} onChange={setComment} label="Comment" />
						</div>

						<div className="form__buttons m-t">
							<Button
								type="button"
								buttonStyle={`${SECONDARY} ${FULL_W} ${MEDIUM_H}`}
								variant={CONTAINED}
								onClick={closeModal}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								buttonStyle={`${DANGER} ${FULL_W} ${MEDIUM_H} ${MARGIN_LEFT} active`}
								variant={CONTAINED}
								onClick={onClick}
							>
								Reject
							</Button>
						</div>
					</>
				}
			/>
		</>
	)
}

export default React.memo(RejectButton)
