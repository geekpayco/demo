import { formatUnits, parseUnits } from 'ethers'
import QRCode from 'qrcode'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { onOpenNotification } from 'redux/notification/reducer'
import { selectWalletAccount } from 'redux/walletAccount/selectors'
import {
	getApiErrorMessage,
	INearIntentsQuoteInfo,
	INearIntentsToken,
	requestNearIntentsPaymentQuote,
} from 'services/nearIntents'
import { Modal } from 'share'
import { CrossChainSelection } from 'components/Wallet/components/Withdraw/CrossChainSelector'

import ChooseStep from './ChooseStep'
import DepositStep from './DepositStep'
import { setIntentsPayOpen } from './intentsPayGate'
import InvoiceRows, { IInvoiceRow } from './InvoiceRows'
import useConfidentiality from './useConfidentiality'
import useIntentStatusPoll from './useIntentStatusPoll'
import usePayFromWallet from './usePayFromWallet'

import './index.scss'

// Payment flow for NEAR Intents payment requests - one or several settled by a single
// deposit. The payer picks any supported asset on any chain; the backend (which holds the
// 1Click credential) quotes the summed totals with EXACT_OUTPUT so the treasury receives
// exactly the invoiced USD amount, and returns a deposit address. One transfer to that
// address settles every invoice - the backend polls 1Click and marks each one paid itself,
// so closing this modal mid-payment loses nothing.

// USD totals are summed in BigInt space; six decimals of headroom so any sub-cent invoice
// amount still parses.
const AMOUNT_DECIMALS = 6

export interface IPayableInvoice {
	id: string
	amount: number | string
	// The human-facing invoice number for the per-invoice rows; the rows only render for a
	// multi-invoice payment.
	invoiceNumber?: number | string | null
}

interface IIntentsPayModalProps {
	isOpen: boolean
	invoices: IPayableInvoice[]
	onClose: () => void
	onPaid?: () => void
}

const IntentsPayModal: React.FC<IIntentsPayModalProps> = ({
	isOpen,
	invoices,
	onClose,
	onPaid = undefined,
}) => {
	const dispatch = useDispatch()
	const { walletAccount } = useSelector(selectWalletAccount)

	const [token, setToken] = useState<INearIntentsToken | null>(null)
	const [refundTo, setRefundTo] = useState('')
	const [preview, setPreview] = useState<INearIntentsQuoteInfo | null>(null)
	const [committed, setCommitted] = useState<INearIntentsQuoteInfo | null>(null)
	const [qrDataUrl, setQrDataUrl] = useState('')
	const [isPaid, setIsPaid] = useState(false)
	const [isLoading, setIsLoading] = useState(false)
	const [error, setError] = useState('')

	const { canPayFromWallet, payFromWallet, walletError } = usePayFromWallet(token, committed)

	const { intentStatus, invoices: invoiceInfo } = useIntentStatusPoll(
		committed?.depositAddress,
		isOpen && Boolean(committed?.depositAddress) && !isPaid,
		(info) => invoices.every((invoice) => info[invoice.id]?.status === 'paid'),
		() => {
			setIsPaid(true)
			dispatch(onOpenNotification({
				message: invoices.length > 1
					? 'Payment requests have been paid'
					: 'Payment request has been paid',
				notificationType: 'success',
			}))
			onPaid?.()
		},
	)

	useEffect(() => {
		if (isOpen) setError('')
	}, [isOpen])

	// While this modal is open it owns the wallet's active chain - see intentsPayGate.
	useEffect(() => {
		setIntentsPayOpen(isOpen)

		return () => {
			setIntentsPayOpen(false)
		}
	}, [isOpen])

	const totalAmount = Number(formatUnits(
		invoices.reduce(
			(sum, invoice) => sum + parseUnits(String(invoice.amount), AMOUNT_DECIMALS), 0n),
		AMOUNT_DECIMALS,
	))

	// The selector owns the chain/token choice and the per-chain refund-address prefill; a
	// chain change arrives here with the address already re-prefilled for the new chain.
	const onSelectionChange = ({ token: selected, recipient }: CrossChainSelection) => {
		setToken(selected)
		setRefundTo(recipient)
		setPreview(null)
	}

	const {
		confidential, onConfidentialChange, confidentialityParams,
	} = useConfidentiality(() => setPreview(null))

	const requestQuote = (dry?: boolean) =>
		requestNearIntentsPaymentQuote({
			ids: invoices.map((invoice) => invoice.id),
			originAsset: token?.assetId ?? '',
			refundTo,
			...dry ? { dry } : {},
			...confidentialityParams,
		})

	const getPreview = () => {
		if (!token || !refundTo) return

		setIsLoading(true)
		setError('')
		requestQuote(true)
			.then((data) => setPreview(data.quote))
			.catch((er) => setError(getApiErrorMessage(er)))
			.finally(() => setIsLoading(false))
	}

	const commitQuote = () => {
		if (!token || !refundTo) return

		setIsLoading(true)
		setError('')
		requestQuote()
			.then((data) => {
				setCommitted(data.quote)

				return QRCode.toDataURL(data.quote?.depositAddress ?? '')
			})
			.then(setQrDataUrl)
			.catch((er) => setError(getApiErrorMessage(er)))
			.finally(() => setIsLoading(false))
	}

	const shownError = error || walletError

	// The amounts come from the committed quote's own snapshot once one exists, so the rows
	// always show what this deposit pays for - not a total edited afterwards.
	const invoiceRows: IInvoiceRow[] = invoices.length > 1
		? invoices.map((invoice) => ({
			id: invoice.id,
			label: `#${invoice.invoiceNumber} · ${invoiceInfo[invoice.id]?.amount ?? invoice.amount} USD`,
			...committed ? { status: invoiceInfo[invoice.id]?.status ?? '' } : {},
		}))
		: []

	return (
		<Modal
			isOpen={isOpen}
			onClose={onClose}
			className="intents-pay"
			component={
				<div className="intents-pay__body">
					<h2 className="h2 m-b-half">Pay {totalAmount} USD</h2>

					{!committed ? (
						<>
							{invoiceRows.length ? (
								<InvoiceRows rows={invoiceRows} className="m-b-half" />
							) : null}
							<ChooseStep
								totalAmount={totalAmount}
								walletAccount={(walletAccount as string) ?? ''}
								token={token}
								refundTo={refundTo}
								confidential={confidential}
								preview={preview}
								isLoading={isLoading}
								onSelectionChange={onSelectionChange}
								onConfidentialChange={onConfidentialChange}
								onGetPreview={getPreview}
								onCommit={commitQuote}
							/>
						</>
					) : (
						<DepositStep
							token={token}
							committed={committed}
							qrDataUrl={qrDataUrl}
							intentStatus={intentStatus}
							isPaid={isPaid}
							canPayFromWallet={canPayFromWallet}
							onPayFromWallet={payFromWallet}
							onClose={onClose}
							invoiceRows={invoiceRows.length ? invoiceRows : undefined}
						/>
					)}

					{shownError ? (
						<p className="intents-pay__error text-small m-t-half">{shownError}</p>
					) : null}
				</div>
			}
		/>
	)
}

export default IntentsPayModal
