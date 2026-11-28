import React, { useState } from 'react'
import { useDispatch } from 'react-redux'

import buttonSettings from 'constants/buttonSettings'
import { IInvoice } from 'redux/invoice/types'
import { onOpenNotification } from 'redux/notification/reducer'
import { fetchInvoicesReadyToPay } from 'services/invoices'
import { getApiErrorMessage } from 'services/nearIntents'
import { Button } from 'share'
import IntentsPayModal from 'share/IntentsPayButton/IntentsPayModal'
import { isIntentsInvoice } from 'utils/invoiceUtils'

const { PRIMARY, MEDIUM_H, MARGIN_LEFT, CONTAINED } = buttonSettings

// Pays every awaiting intents payment request with one deposit, through the same modal the
// per-invoice Pay button uses. The ready-to-pay set is fetched directly (not through the
// shared redux request) so this button and the escrow bulk button never react to each
// other's clicks.
const BulkIntentsPayment = () => {
	const dispatch = useDispatch()

	const [isOpen, setIsOpen] = useState(false)
	const [invoices, setInvoices] = useState<IInvoice[]>([])
	const [isLoading, setIsLoading] = useState(false)

	const onBulkIntentsClick = () => {
		setIsLoading(true)
		fetchInvoicesReadyToPay()
			.then((data) => {
				const intentsInvoices = (data.invoices ?? []).filter(isIntentsInvoice)

				if (intentsInvoices.length) {
					setInvoices(intentsInvoices)
					setIsOpen(true)
				} else {
					dispatch(onOpenNotification({
						message: 'No intents payment requests available for bulk payment found',
						notificationType: 'info',
					}))
				}
			})
			.catch((er) => dispatch(onOpenNotification({
				message: getApiErrorMessage(er),
				notificationType: 'error',
			})))
			.finally(() => setIsLoading(false))
	}

	return (
		<>
			<Button
				type="button"
				buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
				variant={CONTAINED}
				onClick={onBulkIntentsClick}
				disabled={isLoading}
			>
				Bulk intents payment
			</Button>
			{/* Remounted per open: every click pays the then-current ready-to-pay set. */}
			{isOpen ? (
				<IntentsPayModal
					isOpen
					invoices={invoices.map((invoice) => ({
						id: invoice.id,
						amount: invoice.total_amount ?? 0,
						invoiceNumber: invoice.invoice_id,
					}))}
					onClose={() => setIsOpen(false)}
				/>
			) : null}
		</>
	)
}

export default React.memo(BulkIntentsPayment)
