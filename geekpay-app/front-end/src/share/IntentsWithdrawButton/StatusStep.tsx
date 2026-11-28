import React from 'react'

import buttonSettings from 'constants/buttonSettings'
import { INearIntentsQuoteInfo, INearIntentsToken } from 'services/nearIntents'
import { Button } from 'share'

// Status labels from the withdrawal side: the treasury is the depositor, so the contractor
// sends nothing - the flow reads as "preparing -> delivering -> sent".
const WITHDRAWAL_STATUS_LABELS: Record<string, string> = {
	PENDING_DEPOSIT: 'Preparing transfer',
	KNOWN_DEPOSIT_TX: 'Transfer sent, delivering',
	PROCESSING: 'Converting and delivering',
	SUCCESS: 'Funds sent',
	INCOMPLETE_DEPOSIT: 'Delivery incomplete',
	REFUNDED: 'Returned to treasury - you can withdraw again',
	FAILED: 'Failed - nothing was sent',
	UNKNOWN: 'Processing',
}

const { SECONDARY, MEDIUM_H, CONTAINED } = buttonSettings

interface IStatusStepProps {
	token: INearIntentsToken | null
	committed: INearIntentsQuoteInfo
	recipient: string
	intentStatus: string
	isDone: boolean
	onClose: () => void
}

// Step two: the treasury has been asked to deliver the payout; there is nothing for the
// contractor to do but watch it settle. The backend is the authority - the modal mirrors it.
const StatusStep: React.FC<IStatusStepProps> = ({
	token,
	committed,
	recipient,
	intentStatus,
	isDone,
	onClose,
}) => (
	<>
		<p className="text-small text-grey">
			Sending <b>{committed.amountOutFormatted} {token?.symbol}</b> on{' '}
			{token?.blockchain} to:
		</p>
		<p className="intents-pay__address text-small">{recipient}</p>

		<p className="text-small m-t-half">
			Status: <b>{WITHDRAWAL_STATUS_LABELS[intentStatus] ?? intentStatus}</b>
		</p>

		<div className="flex justify-end m-t">
			<Button
				type="button"
				buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
				variant={CONTAINED}
				onClick={onClose}
			>
				{isDone ? 'Done' : 'Close'}
			</Button>
		</div>
	</>
)

export default StatusStep
