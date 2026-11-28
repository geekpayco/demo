import React, { useState } from 'react'
import { useDispatch } from 'react-redux'

import buttonSettings from 'constants/buttonSettings'
import { onOpenNotification } from 'redux/notification/reducer'
import {
	getApiErrorMessage,
	INearIntentsQuoteInfo,
	INearIntentsToken,
	requestNearIntentsRefundQuote,
} from 'services/nearIntents'
import { Button, Modal } from 'share'
import { CrossChainSelection } from 'components/Wallet/components/Withdraw/CrossChainSelector'
import useConfidentiality from 'share/IntentsPayButton/useConfidentiality'
import useIntentStatusPoll from 'share/IntentsPayButton/useIntentStatusPoll'

// The refund is the withdrawal flow on the customer side: same picker, same signature, same
// status polling - only the API purpose (REFUND) and the copy differ, so the steps are reused.
import ChooseStep from 'share/IntentsWithdrawButton/ChooseStep'
import StatusStep from 'share/IntentsWithdrawButton/StatusStep'
import useWithdrawalSignature from 'share/IntentsWithdrawButton/useWithdrawalSignature'

import 'share/IntentsPayButton/index.scss'

const { PRIMARY, SMALL_H, MARGIN_LEFT, CONTAINED } = buttonSettings

// Cancellation flow for a paid NEAR Intents invoice, initiated by the customer who paid. While
// the funds still sit in the treasury (before the contractor withdraws), the customer signs an
// EIP-712 message authorizing a refund of the invoice total back to a chain/token they choose;
// the backend verifies it, moves treasury funds, and voids the invoice on settlement.

interface IIntentsRefundButtonRequired {
	invoiceId: string
	totalAmount: number
}

interface IIntentsRefundButtonOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
	onRefunded?: () => void
}

interface IIntentsRefundButton
	extends IIntentsRefundButtonRequired, IIntentsRefundButtonOptional {}

const IntentsRefundButton: React.FC<IIntentsRefundButton> = ({
	invoiceId,
	totalAmount,
	buttonStyle = `${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
	onRefunded = undefined,
}) => {
	const dispatch = useDispatch()
	const { signWithdrawal, isSigning, signError } = useWithdrawalSignature()

	const [isOpen, setIsOpen] = useState(false)
	const [token, setToken] = useState<INearIntentsToken | null>(null)
	const [recipient, setRecipient] = useState('')
	const [preview, setPreview] = useState<INearIntentsQuoteInfo | null>(null)
	const [committed, setCommitted] = useState<INearIntentsQuoteInfo | null>(null)
	const [isDone, setIsDone] = useState(false)
	const [isLoading, setIsLoading] = useState(false)
	const [error, setError] = useState('')

	const { intentStatus } = useIntentStatusPoll(
		committed?.depositAddress,
		isOpen && Boolean(committed?.depositAddress) && !isDone,
		(info) => info[invoiceId]?.status === 'void',
		() => {
			setIsDone(true)
			dispatch(onOpenNotification({
				message: 'Refund complete',
				notificationType: 'success',
			}))
			onRefunded?.()
		},
	)

	const openModal = () => {
		setIsOpen(true)
		setError('')
	}

	const closeModal = () => setIsOpen(false)

	const onSelectionChange = ({ token: selected, recipient: to }: CrossChainSelection) => {
		setToken(selected)
		setRecipient(to)
		setPreview(null)
	}

	const {
		confidential, onConfidentialChange, confidentialityParams,
	} = useConfidentiality(() => setPreview(null))

	const getPreview = () => {
		if (!token || !recipient) return

		setIsLoading(true)
		setError('')
		requestNearIntentsRefundQuote({
			id: invoiceId,
			destinationAsset: token.assetId,
			recipient,
			dry: true,
			...confidentialityParams,
		})
			.then((data) => setPreview(data.quote))
			.catch((er) => setError(getApiErrorMessage(er)))
			.finally(() => setIsLoading(false))
	}

	// Committing moves treasury funds, so it is authorized by a fresh signature over this exact
	// invoice, destination and recipient - the same EIP-712 message the withdrawal signs.
	const commitRefund = async () => {
		if (!token || !recipient) return

		const auth = await signWithdrawal({
			invoiceId,
			destinationAsset: token.assetId,
			recipient,
		})
		if (!auth) return

		setIsLoading(true)
		setError('')
		requestNearIntentsRefundQuote({
			id: invoiceId,
			destinationAsset: token.assetId,
			recipient,
			...confidentialityParams,
			deadline: auth.deadline,
			signature: auth.signature,
		})
			.then((data) => setCommitted(data.quote))
			.catch((er) => setError(getApiErrorMessage(er)))
			.finally(() => setIsLoading(false))
	}

	const shownError = error || signError

	return (
		<>
			<Button
				type="button"
				buttonStyle={buttonStyle}
				variant={variant}
				onClick={openModal}
			>
				Cancel &amp; refund
			</Button>
			<Modal
				isOpen={isOpen}
				onClose={closeModal}
				className="intents-pay"
				component={
					<div className="intents-pay__body">
						<h2 className="h2 m-b-half">Cancel &amp; refund {totalAmount} USD</h2>

						{!committed ? (
							<ChooseStep
								totalAmount={totalAmount}
								token={token}
								recipient={recipient}
								confidential={confidential}
								preview={preview}
								isLoading={isLoading || isSigning}
								onSelectionChange={onSelectionChange}
								onConfidentialChange={onConfidentialChange}
								onGetPreview={getPreview}
								onCommit={commitRefund}
								intro="Refund to any supported token on any chain. You receive the invoiced amount back - the quote includes conversion, and GeekPay pays the network fee."
								commitLabel="Sign & refund"
							/>
						) : (
							<StatusStep
								token={token}
								committed={committed}
								recipient={recipient}
								intentStatus={intentStatus}
								isDone={isDone}
								onClose={closeModal}
							/>
						)}

						{shownError ? (
							<p className="intents-pay__error text-small m-t-half">{shownError}</p>
						) : null}
					</div>
				}
			/>
		</>
	)
}

export default React.memo(IntentsRefundButton)
