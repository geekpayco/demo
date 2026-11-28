import React, { useState } from 'react'

import buttonSettings from 'constants/buttonSettings'
import { Button } from 'share'

import IntentsPayModal from './IntentsPayModal'

const { PRIMARY, SMALL_H, MARGIN_LEFT, CONTAINED } = buttonSettings

interface IIntentsPayButtonRequired {
	invoiceId: string
	totalAmount: number
}

interface IIntentsPayButtonOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
	onPaid?: () => void
}

interface IIntentsPayButton extends IIntentsPayButtonRequired, IIntentsPayButtonOptional {}

// The per-invoice Pay button: opens the shared intents pay modal for just this payment
// request. The modal stays mounted so a payer who closes it mid-payment finds their
// committed quote (and its deposit address) again on reopen.
const IntentsPayButton: React.FC<IIntentsPayButton> = ({
	invoiceId,
	totalAmount,
	buttonStyle = `${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
	onPaid = undefined,
}) => {
	const [isOpen, setIsOpen] = useState(false)

	return (
		<>
			<Button
				type="button"
				buttonStyle={buttonStyle}
				variant={variant}
				onClick={() => setIsOpen(true)}
			>
				Pay
			</Button>
			<IntentsPayModal
				isOpen={isOpen}
				invoices={[{ id: invoiceId, amount: totalAmount }]}
				onClose={() => setIsOpen(false)}
				onPaid={onPaid}
			/>
		</>
	)
}

export default React.memo(IntentsPayButton)
