import { useEffect, useState } from 'react'

import {
	fetchNearIntentsStatus,
	INearIntentsInvoiceStatuses,
} from 'services/nearIntents'

const POLL_MS = 7_000

// Mirrors an intent's settlement into a modal, shared by the pay, withdraw and refund flows.
// Polls the status endpoint while `enabled`, exposes the intent status and the per-invoice
// map, and fires onSettled when the caller's predicate holds. The backend is the authority
// on settlement - it flips the invoices itself; this hook only watches.
const useIntentStatusPoll = (
	depositAddress: string | undefined,
	enabled: boolean,
	isSettled: (invoices: INearIntentsInvoiceStatuses) => boolean,
	onSettled: () => void,
) => {
	const [intentStatus, setIntentStatus] = useState('PENDING_DEPOSIT')
	const [invoices, setInvoices] = useState<INearIntentsInvoiceStatuses>({})

	useEffect(() => {
		if (!enabled || !depositAddress) return undefined

		const poll = () => {
			fetchNearIntentsStatus(depositAddress)
				.then((data) => {
					setIntentStatus(data.intent?.status ?? '')

					const info = data.invoices ?? {}
					setInvoices(info)

					if (isSettled(info)) onSettled()
				})
				.catch(() => {})
		}

		poll()
		const timer = setInterval(poll, POLL_MS)

		return () => clearInterval(timer)
	}, [enabled, depositAddress])

	return { intentStatus, invoices }
}

export default useIntentStatusPoll
