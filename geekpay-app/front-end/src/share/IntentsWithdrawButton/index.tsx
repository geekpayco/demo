import React, { useState } from 'react'
import { useDispatch } from 'react-redux'

import buttonSettings from 'constants/buttonSettings'
import { onOpenNotification } from 'redux/notification/reducer'
import {
	getApiErrorMessage,
	INearIntentsQuoteInfo,
	INearIntentsToken,
	requestNearIntentsWithdrawalQuote,
} from 'services/nearIntents'
import { Button, Modal } from 'share'
import { CrossChainSelection } from 'components/Wallet/components/Withdraw/CrossChainSelector'
import useConfidentiality from 'share/IntentsPayButton/useConfidentiality'
import useIntentStatusPoll from 'share/IntentsPayButton/useIntentStatusPoll'

import ChooseStep from './ChooseStep'
import StatusStep from './StatusStep'
import useWithdrawalSignature from './useWithdrawalSignature'

// The withdrawal styles ride along with the pay modal's stylesheet.
import 'share/IntentsPayButton/index.scss'

const { PRIMARY, SMALL_H, MARGIN_LEFT, CONTAINED } = buttonSettings

// Withdrawal flow for a paid NEAR Intents invoice. The contractor picks any supported asset
// on any chain to be paid out in; the backend quotes it EXACT_INPUT against the treasury and
// moves treasury funds itself, so there is nothing for the contractor to send. Moving
// treasury money off a session alone is not enough - the contractor signs an EIP-712 message
// authorizing this exact payout before the backend commits it. The backend polls 1Click and
// closes the invoice on settlement, so closing this modal mid-withdrawal loses nothing.

interface IIntentsWithdrawButtonRequired {
	invoiceId: string
	totalAmount: number
}

interface IIntentsWithdrawButtonOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
	onWithdrawn?: () => void
}

interface IIntentsWithdrawButton
	extends IIntentsWithdrawButtonRequired, IIntentsWithdrawButtonOptional {}

const IntentsWithdrawButton: React.FC<IIntentsWithdrawButton> = ({
	invoiceId,
	totalAmount,
	buttonStyle = `${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
	onWithdrawn = undefined,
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
		(info) => info[invoiceId]?.status === 'closed',
		() => {
			setIsDone(true)
			dispatch(onOpenNotification({
				message: 'Withdrawal complete',
				notificationType: 'success',
			}))
			onWithdrawn?.()
		},
	)

	const openModal = () => {
		setIsOpen(true)
		setError('')
	}

	const closeModal = () => setIsOpen(false)

	// The selector owns the chain/token choice and the per-chain address prefill; a chain
	// change arrives here with the recipient already re-prefilled for the new chain.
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
		requestNearIntentsWithdrawalQuote({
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

	// Committing moves treasury funds, so it is authorized by a fresh signature over this
	// exact invoice, destination and recipient.
	const commitWithdrawal = async () => {
		if (!token || !recipient) return

		const auth = await signWithdrawal({
			invoiceId,
			destinationAsset: token.assetId,
			recipient,
		})
		if (!auth) return

		setIsLoading(true)
		setError('')
		requestNearIntentsWithdrawalQuote({
			id: invoiceId,
			destinationAsset: token.assetId,
			recipient,
			...confidentialityParams,
			deadline: auth.deadline,
			signature: auth.signature,
			signatureType: auth.signatureType,
			publicKey: auth.publicKey,
			nonce: auth.nonce,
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
				Withdraw
			</Button>
			<Modal
				isOpen={isOpen}
				onClose={closeModal}
				className="intents-pay"
				component={
					<div className="intents-pay__body">
						<h2 className="h2 m-b-half">Withdraw {totalAmount} USD</h2>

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
								onCommit={commitWithdrawal}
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

export default React.memo(IntentsWithdrawButton)
