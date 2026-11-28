import React from 'react'

import buttonSettings from 'constants/buttonSettings'
import { INearIntentsQuoteInfo, INearIntentsToken } from 'services/nearIntents'
import { Button } from 'share'

import InvoiceRows, { IInvoiceRow } from './InvoiceRows'

const INTENT_STATUS_LABELS: Record<string, string> = {
	PENDING_DEPOSIT: 'Waiting for your transfer',
	KNOWN_DEPOSIT_TX: 'Transfer seen, waiting for confirmation',
	PROCESSING: 'Converting and delivering',
	SUCCESS: 'Paid',
	INCOMPLETE_DEPOSIT: 'Received less than the quoted amount',
	REFUNDED: 'Refunded to your wallet',
	FAILED: 'Failed - nothing was taken',
	UNKNOWN: 'Processing',
}

const { PRIMARY, SECONDARY, MEDIUM_H, MARGIN_LEFT, CONTAINED } = buttonSettings

interface IDepositStepProps {
	token: INearIntentsToken | null
	committed: INearIntentsQuoteInfo
	qrDataUrl: string
	intentStatus: string
	isPaid: boolean
	canPayFromWallet: boolean
	onPayFromWallet: () => void
	onClose: () => void
	// A multi-invoice payment settles several invoices with the one deposit above - one row
	// per invoice so the payer can watch each request flip to paid.
	invoiceRows?: IInvoiceRow[]
}

// Step two: one transfer of the exact quoted amount to the reserved deposit address settles
// the payment. The backend is the authority on settlement - the modal only mirrors it.
const DepositStep: React.FC<IDepositStepProps> = ({
	token,
	committed,
	qrDataUrl,
	intentStatus,
	isPaid,
	canPayFromWallet,
	onPayFromWallet,
	onClose,
	invoiceRows = undefined,
}) => {
	// Date and time: 1Click deadlines run days out (currently +72h), so a bare time would
	// read as today.
	const deadlineLabel = committed.deadline
		? new Date(committed.deadline).toLocaleString()
		: null

	return (
		<>
			<p className="text-small text-grey">
				Send exactly{' '}
				<b>{committed.amountInFormatted} {token?.symbol}</b> on{' '}
				{token?.blockchain} to this address
				{deadlineLabel ? ` before ${deadlineLabel}` : ''}:
			</p>
			{qrDataUrl ? (
				<img
					className="intents-pay__qr m-t-half"
					src={qrDataUrl}
					alt="Deposit address QR"
				/>
			) : null}
			<p className="intents-pay__address text-small">
				{committed.depositAddress}
			</p>

			<p className="text-small m-t-half">
				Status: <b>{INTENT_STATUS_LABELS[intentStatus] ?? intentStatus}</b>
			</p>

			{invoiceRows?.length ? (
				<InvoiceRows rows={invoiceRows} className="m-t-half" />
			) : null}

			<div className="flex justify-end m-t">
				{canPayFromWallet && !isPaid ? (
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						variant={CONTAINED}
						onClick={onPayFromWallet}
					>
						Pay from wallet
					</Button>
				) : null}
				<Button
					type="button"
					buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
					variant={CONTAINED}
					onClick={onClose}
				>
					{isPaid ? 'Done' : 'Close'}
				</Button>
			</div>
		</>
	)
}

export default DepositStep
