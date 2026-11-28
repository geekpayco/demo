import Balances from 'components/Wallet/components/Balances'

import buttonStyles from 'constants/buttonSettings'
import { WALLET_MANUALLY_DISCONNECTED } from 'constants/localStorageKeys'
import { useMetaMask } from 'metamask-react'

import React, { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ProtocolEnumType, WalletEnumType } from 'redux/invoice/types'
import { setUserAccountRequest } from 'redux/user/reducer'
import { selectUser } from 'redux/user/selectors'
import {
	resetWalletAccount,
	setWalletAccount,
} from 'redux/walletAccount/reducer'

import { selectWalletAccount } from 'redux/walletAccount/selectors'

import { Button, TextCopy } from 'share'
import { isIntentsPayOpen } from 'share/IntentsPayButton/intentsPayGate'
import {
	getErcChainIdByProtocol,
	getWalletExtensionNotAvailableMessage, onCatchForWalletExtension,
	updateMetaMaskTokensBalance,
} from 'utils/wallets'
import { onOpenNotification } from 'redux/notification/reducer'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonStyles

const MetaMaskProtocolWallet: React.FC<{
	children?: React.ReactNode,
	protocol: ProtocolEnumType
}> = ({
	children,
	protocol = ProtocolEnumType.ETH,
}) => {
	const dispatch = useDispatch()

	const { status, connect, account, ethereum, chainId } = useMetaMask()

	const {
		walletAccount,
		walletProtocol,
		walletBalances,
	} = useSelector(selectWalletAccount)
	const { user } = useSelector(selectUser)

	const onConnectClick = () => {
		if (status !== 'unavailable') {
			localStorage.removeItem(WALLET_MANUALLY_DISCONNECTED)
			connect().catch((e) => onCatchForWalletExtension(dispatch, e))
		} else {
			dispatch(
				onOpenNotification({
					message: getWalletExtensionNotAvailableMessage(WalletEnumType.METAMASK_WALLET),
					notificationType: 'info',
				}),
			)
		}
	}

	const handleDisconnect = () => {
		// metamask-react keeps status 'connected' while the site stays authorized in the
		// extension, so the effects below re-populate the wallet on the next render/refresh.
		// This flag makes the disconnect stick until the user clicks Connect again.
		localStorage.setItem(WALLET_MANUALLY_DISCONNECTED, 'true')
		dispatch(
			resetWalletAccount(),
		)
	}

	useEffect(() => {
		const currentChainId = getErcChainIdByProtocol(protocol)
		const manuallyDisconnected = localStorage.getItem(WALLET_MANUALLY_DISCONNECTED) === 'true'

		if (!manuallyDisconnected && status === 'connected' && account && currentChainId === chainId) {
			updateMetaMaskTokensBalance(
				ethereum,
				account,
				protocol,
				dispatch,
			)

			dispatch(
				setWalletAccount({
					walletAccount: account,
					walletProtocol: protocol,
				}),
			)

			if (account !== user.account_id || user.protocol !== protocol) {
				dispatch(
					setUserAccountRequest({
						protocol,
						accountId: account,
						wallet: WalletEnumType.METAMASK_WALLET,
					}),
				)
			}
		}

		return () => {
			dispatch(resetWalletAccount())
		}
	}, [account, ethereum, status, protocol, chainId])

	useEffect(() => {
		const currentChainId = getErcChainIdByProtocol(protocol)
		const manuallyDisconnected = localStorage.getItem(WALLET_MANUALLY_DISCONNECTED) === 'true'

		// An open intents pay modal owns the wallet's chain (it switches to the deposit chain,
		// e.g. base) - switching back to the protocol chain here would race it and the payment
		// would be built on the wrong network.
		if (!manuallyDisconnected && !isIntentsPayOpen() && status === 'connected' && account && currentChainId !== chainId) {
			ethereum.request({
				'method': 'wallet_switchEthereumChain',
				'params': [
					{
						'chainId': currentChainId,
					},
				],
			}).catch((e: any) => onCatchForWalletExtension(dispatch, e))
		}
		// status, account and chainId are all needed here. On a first connect only these change -
		// protocol does not - so with protocol alone the switch never fired and the wallet could
		// not be registered unless the extension already happened to be on the right network.
	}, [protocol, status, account, chainId])

	if (status !== 'connected' || !walletAccount) {
		return (
			<>
				{children}
				<div className="connect-wallet__wrapper flex-column m-t width-full">
					<Button
						type="button"
						variant={CONTAINED}
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						onClick={onConnectClick}
					>
						Connect MetaMask
					</Button>
					<p className="m-t-half text-pre-wrap text-right">
						Don&apos;t have wallet?&nbsp;Try&nbsp;<a
						href="https://metamask.io/download/"
						target="_blank"
						rel="noopener noreferrer"
						className="text-underline"
					>
						MetaMask
					</a>
					</p>
				</div>
			</>
		)
	}

	return (
		<>
			{children}
			<div className="current-balance__wallet-balance flex-column">
				<TextCopy text={account} notificationMessage="The wallet id copied"/>
				{walletBalances && walletProtocol === protocol && (
					<Balances
						walletProtocol={walletProtocol}
						walletBalances={walletBalances}
					/>
				)}
			</div>
			<div className="m-t-quarter text-right width-full">
				<Button
					onClick={handleDisconnect}
					type="button"
					variant="text"
					buttonStyle="without-uppercase"
				>
					Disconnect
				</Button>
			</div>
		</>
	)
}

export default MetaMaskProtocolWallet
