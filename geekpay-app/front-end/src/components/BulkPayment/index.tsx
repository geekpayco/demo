import buttonSettings from 'constants/buttonSettings'
import React, { useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useUpdateEffect } from 'react-use'
import { ProtocolEnumType } from 'redux/invoice/types'
import { onOpenNotification } from 'redux/notification/reducer'
import { selectInvoices } from 'redux/invoices/selectors'

import { ToggleGroupButton, Button, H2, Modal } from 'share'

import {
	blockchainListShort,
	getCurrenciesByProtocol,
} from 'utils/wallets'
import {
	CHECKOUT_PAGE_INVOICE_IDS, USER_PROTOCOL,
} from 'constants/localStorageKeys'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import paths from 'navigation/paths'
import { useNavigate } from 'react-router'
import { getInvoicesReadyToPayRequest } from 'redux/invoices/reducer'
import { selectUser } from 'redux/user/selectors'
import { isIntentsInvoice } from 'utils/invoiceUtils'

import './index.scss'

const { SECONDARY, PRIMARY, MEDIUM_H, MARGIN_LEFT, CONTAINED } =
	buttonSettings

const BulkPayment = () => {
	const navigate = useNavigate()
	const dispatch = useDispatch()

	const { user } = useSelector(selectUser)
	const {
		isInvoicesReadyToPayLoading,
		invoicesReadyToPay: {
			invoices, protocols, tokens
		},
	} = useSelector(selectInvoices)

	const [isModalOpened, setIsModalOpened] = useState(false)
	const [protocol, setProtocol] = useState<string | undefined>()
	const [token, setToken] = useState<string | undefined>()

	// Intents invoices are chain-agnostic and settle through the bulk-intents flow - they must
	// never ride the escrow checkout, which derives a single chain/contract from the token.
	const escrowInvoices = useMemo(
		() => invoices.filter((invoice) => !isIntentsInvoice(invoice)),
		[invoices],
	)

	const onBulkPaymentClick = () => {
		dispatch(
			getInvoicesReadyToPayRequest()
		)
	}

	const onChangeProtocol = (
		event: React.MouseEvent<HTMLElement>,
		value: string
	) => {
		if (value) {
			setProtocol(value)
		}
	}

	const onChangeCurrency = (
		event: React.MouseEvent<HTMLElement>,
		value: string,
	) => {
		if (value) {
			setToken(value)
		}
	}

	const onSubmit = () => {
		localStorage.setItem(
			CHECKOUT_PAGE_INVOICE_IDS, JSON.stringify(
				escrowInvoices
					.filter(invoice => invoice.token === token)
					.map(invoice => invoice.id)
			)
		)

		navigate(paths.checkout)
	}

	const closeModal = () => {
		setProtocol(undefined)
		setToken(undefined)

		setIsModalOpened(false)
	}

	useUpdateEffect(() => {
		if (protocol) {
			const [firstTokenInList] = getCurrenciesByProtocol(
				protocol as ProtocolEnumType,
				false,
				true,
			).filter(list => tokens.includes(list.value as WalletAccountBalanceToken))

			setToken(firstTokenInList.value)
		}
	}, [protocol])

	useUpdateEffect(() => {
		if (protocol && token && !isModalOpened) {
			setIsModalOpened(true)
		}
	}, [protocol, token])

	useUpdateEffect(() => {
		if (isInvoicesReadyToPayLoading) {
			return
		}

		if (escrowInvoices.length) {
			if (protocols.length === 1 && tokens.length === 1) {
				localStorage.setItem(
					CHECKOUT_PAGE_INVOICE_IDS, JSON.stringify(
						escrowInvoices.map(invoice => invoice.id))
				)

				navigate(paths.checkout)
			} else {
				const userProtocol = localStorage.getItem(USER_PROTOCOL) ?? user.protocol

				if (protocols.includes(userProtocol as ProtocolEnumType)) {
					setProtocol(userProtocol)

					return
				}

				const [firstProtocolInList] = blockchainListShort.filter(list => protocols.includes(list.value))

				setProtocol(firstProtocolInList.value)
			}
		} else {
			dispatch(
				onOpenNotification({
					message: `No payment requests available for bulk payment found`,
					notificationType: 'info',
				}),
			)
		}
	}, [isInvoicesReadyToPayLoading])

	return (
		<>
			<Button
				type="button"
				buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
				variant={CONTAINED}
				onClick={onBulkPaymentClick}
				disabled={isInvoicesReadyToPayLoading}
			>
				Bulk payment
			</Button>
			<Modal
				isOpen={isModalOpened}
				onClose={closeModal}
				component={
					<>
						<H2 className="flex m-b-half">Bulk payment</H2>
						{protocol && token ? (
							<>
								<ToggleGroupButton
									label="Select protocol"
									className="text-medium m-b-quarter"
									value={protocol}
									onChange={onChangeProtocol}
									groupList={blockchainListShort.filter(list => protocols.includes(list.value))}
								/>
								<ToggleGroupButton
									label="Select currency"
									className="text-medium m-t m-b-quarter"
									value={token}
									onChange={onChangeCurrency}
									groupList={getCurrenciesByProtocol(
										protocol as ProtocolEnumType,
										false,
										true,
									).filter(list => tokens.includes(list.value as WalletAccountBalanceToken))}
								/>
							</>
						) : null}

						<div className="form__buttons m-t">
							<Button
								type="button"
								buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
								variant={CONTAINED}
								onClick={closeModal}
							>
								Cancel
							</Button>
							<Button
								type="button"
								buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
								variant={CONTAINED}
								onClick={onSubmit}
								disabled={!token}
							>
								Proceed to checkout
							</Button>
						</div>
					</>
				}
			/>
		</>
	)
}

export default BulkPayment
