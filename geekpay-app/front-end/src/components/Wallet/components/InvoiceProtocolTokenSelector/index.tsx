import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectInvoice } from 'redux/invoice/selectors'

import { ProtocolEnumType } from 'redux/invoice/types'

import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

import { ToggleGroupButton } from 'share'

import { getProtocolByToken, isIntentsInvoice } from 'utils/invoiceUtils'
import {
	blockchainListLong,
	ERC20Protocols,
	getCurrenciesByProtocol, getDefaultTokenByProtocol, IWalletGroup,
} from 'utils/wallets'
import {
	setCurrentInvoiceReceiverAccountId,
	setCurrentInvoiceToken,
} from 'redux/invoice/reducer'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { getUserWalletsRequest } from 'redux/user/reducer'
import { selectUser } from 'redux/user/selectors'
import { getFormattedAccount } from 'utils/userUtils'

const InvoiceProtocolTokenSelector: React.FC = () => {
	const dispatch = useDispatch()

	const { user, userWallets } = useSelector(selectUser)
	const { currentInvoice } = useSelector(selectInvoice)

	const [protocol, setProtocol] = useState<string>(
		getProtocolByToken(currentInvoice.token)
	)
	const [userWalletsList, setUserWalletsList] = useState<IWalletGroup>([])

	const onChange = (event: React.MouseEvent<HTMLElement>, value: string) => {
		if (value) {
			setProtocol(value)
		}
	}

	const onChangeCurrency = (
		event: React.MouseEvent<HTMLElement>,
		value: string
	) => {
		if (value) {
			dispatch(
				setCurrentInvoiceToken(value as WalletAccountBalanceToken)
			)
		}
	}

	const onChangeReceiverAccountId = (
		event: React.MouseEvent<HTMLElement>,
		value: string
	) => {
		if (value) {
			dispatch(
				setCurrentInvoiceReceiverAccountId(value)
			)
		}
	}

	useEffect(() => {
		setProtocol(
			getProtocolByToken(currentInvoice.token)
		)
	}, [currentInvoice.token])

	useEffect(() => {
		const isERC20 = ERC20Protocols.includes(protocol as ProtocolEnumType)

		setUserWalletsList(
			userWallets
				.filter((userWallet) => isERC20
					? ERC20Protocols.includes(userWallet.protocol)
					: userWallet.protocol === protocol
				)
				.map((userWallet) => ({
					label: getFormattedAccount(userWallet.accountId),
					value: userWallet.accountId,
				})),
		)
	}, [userWallets, protocol])

	useEffectOnce(() => {
		if (currentInvoice.receiver.id === user.id) {
			dispatch(getUserWalletsRequest())
		}
	})

	useUpdateEffect(() => {
		dispatch(
			setCurrentInvoiceToken(getDefaultTokenByProtocol(protocol as ProtocolEnumType))
		)
		dispatch(
			setCurrentInvoiceReceiverAccountId(null)
		)
	}, [protocol])

	// An Intents payment request names no chain - the payer picks one when they pay and the
	// contractor picks one when they withdraw - so there is nothing to choose here. Offering the
	// pickers would also let the invoice be moved onto a chain-bound token, which the backend
	// refuses, and the protocol picker would read as "Near" purely because the USD denomination
	// token happens to live on NEAR.
	if (isIntentsInvoice(currentInvoice)) {
		return (
			<>
				<p className="text-medium m-b-quarter">Payment request currency</p>
				<p className="text-small text-grey">
					Billed in USD. The payer chooses which token and chain to pay with, and you
					choose how to be paid when you withdraw.
				</p>
			</>
		)
	}

	return (
		<>
			<ToggleGroupButton
				label="Payment request protocol"
				className="m-b-quarter flex align-items-center"
				value={protocol}
				onChange={onChange}
				orientation="vertical"
				groupList={blockchainListLong}
			/>
			<ToggleGroupButton
				label="Payment request currency"
				className="m-t-half m-b-quarter flex align-items-center"
				value={currentInvoice.token}
				onChange={onChangeCurrency}
				orientation="vertical"
				groupList={getCurrenciesByProtocol(protocol as ProtocolEnumType)}
			/>
			{currentInvoice.receiver.id === user.id && userWalletsList.length > 1 ? (
				<ToggleGroupButton
					label="Receiving wallet"
					className="m-t-half m-b-quarter flex align-items-center"
					orientation="vertical"
					value={currentInvoice.receiver_account_id}
					onChange={onChangeReceiverAccountId}
					groupList={userWalletsList}
				/>
			) : null}
		</>
	)
}

export default InvoiceProtocolTokenSelector
