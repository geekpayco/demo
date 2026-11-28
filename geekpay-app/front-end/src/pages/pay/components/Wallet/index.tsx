import walletBackground from 'assets/wallet-background.svg'
import UserGeekPayBalance from 'components/Wallet/components/UserGeekPayBalance'
import React from 'react'

import { useSelector } from 'react-redux'
import { selectWalletAccount } from 'redux/walletAccount/selectors'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

import { ExtraSmallParagraph, SemiBoldParagraph } from 'share'
import { getFormattedAccount } from 'utils/userUtils'
import { tokenCoinPrices } from 'utils/invoiceUtils'
import { selectCoinPrices } from 'redux/coinPrices/selectors'

import './index.scss'

interface IPayWallet {
	token: WalletAccountBalanceToken
}

const Wallet: React.FC<IPayWallet> = ({ token }) => {
	const { walletAccount, walletBalances, walletProtocol } =
		useSelector(selectWalletAccount)
	const { coinPrices } = useSelector(selectCoinPrices)

	return (
		<div className="wallet__wrapper">
			<section className="wallet__info">
				<div className="wallet__info__balance">
					{walletProtocol && (
						<div className="wallet__info__desc flex-column">
							<SemiBoldParagraph>
								{walletProtocol.toUpperCase()} Wallet
							</SemiBoldParagraph>
							<ExtraSmallParagraph>
								{!!walletAccount &&
									getFormattedAccount(walletAccount as string)}
							</ExtraSmallParagraph>
						</div>
					)}
				</div>
				{walletBalances && walletProtocol && (
					<UserGeekPayBalance
						balance={walletBalances[token]}
						token={token}
						coinPrice={coinPrices[tokenCoinPrices[token]].usd}
					/>
				)}
				<img
					src={walletBackground}
					alt="Wallet background"
					className="wallet-svg"
				/>
			</section>
		</div>
	)
}

export default Wallet
