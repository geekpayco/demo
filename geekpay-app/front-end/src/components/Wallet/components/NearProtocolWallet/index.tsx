import Balances from 'components/Wallet/components/Balances'
import app_config from 'config/app_config'
import React from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { ProtocolEnumType } from 'redux/invoice/types'

import { Button, TextCopy } from 'share'

import {
	resetWalletAccount,
} from 'redux/walletAccount/reducer'
import { selectWalletAccount } from 'redux/walletAccount/selectors'

import buttonStyles from 'constants/buttonSettings'

import { useWalletSelector } from 'context/WalletSelectorContext'

import { Wallet } from 'utils/nearWallet'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonStyles

const NearProtocolWallet: React.FC<{ children?: React.ReactNode }> = ({
	children,
}) => {
	const dispatch = useDispatch()

	const { selector, modal} = useWalletSelector()

	const { walletAccount, walletBalances, walletProtocol } =
		useSelector(selectWalletAccount)

	const handleSignOut = async () => {
		await Wallet.signOut(selector, walletAccount)

		dispatch(resetWalletAccount())
	}

	const handleSignIn = async () => {
		await handleSignOut()

		modal.show()
	}

	return (
		<>
			{children}
			{walletAccount && walletProtocol === ProtocolEnumType.NEAR ? (
				<>
					<div className="current-balance__wallet-balance">
						<TextCopy text={walletAccount} />
						{walletBalances && walletProtocol === ProtocolEnumType.NEAR && (
							<Balances
								walletProtocol={walletProtocol}
								walletBalances={walletBalances}
							/>
						)}
					</div>
					<div className="m-t-quarter text-right width-full">
						<Button
							onClick={handleSignOut}
							type="button"
							variant="text"
							buttonStyle="without-uppercase"
						>
							Disconnect
						</Button>
					</div>
				</>
			) : (
				<div className="connect-wallet__wrapper flex-column m-t width-full">
					<Button
						type="button"
						variant={CONTAINED}
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						onClick={handleSignIn}
					>
						Connect Near wallet
					</Button>
					<p className="m-t-half text-pre-wrap text-right">
						Don&apos;t have wallet?&nbsp;Try&nbsp;<a
							href={app_config.env.REACT_APP_CREATE_NEAR_WALLET_SITE}
							target="_blank"
							rel="noopener noreferrer"
							className="text-underline"
						>
							Near Wallet
						</a>
					</p>
				</div>
			)}
		</>
	)
}

export default NearProtocolWallet
