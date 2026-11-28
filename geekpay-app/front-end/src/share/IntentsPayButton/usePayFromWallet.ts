import { ethers } from 'ethers'
import { useState } from 'react'
import { useDispatch } from 'react-redux'

import app_config from 'config/app_config'
import { onOpenNotification } from 'redux/notification/reducer'
import {
	INearIntentsQuoteInfo,
	INearIntentsToken,
	submitNearIntentsDepositTxHash,
} from 'services/nearIntents'

// Chains where GeekPay can trigger the transfer from the connected browser wallet, keyed by
// 1Click's blockchain codes (1Click says 'pol', not 'polygon'; 'arb', not 'arbitrum').
// Everything else still works - the payer sends to the deposit address themselves. NEAR and
// TRON one-click transfers are a follow-up MR.
const EVM_CHAIN_IDS: Record<string, string | undefined> = {
	eth: app_config.env.REACT_APP_ETH_CHAIN_ID,
	bsc: app_config.env.REACT_APP_BSC_CHAIN_ID,
	pol: app_config.env.REACT_APP_POLYGON_CHAIN_ID,
	base: app_config.env.REACT_APP_BASE_CHAIN_ID,
	arb: app_config.env.REACT_APP_ARBITRUM_CHAIN_ID,
}

// One transfer from the connected wallet: an ERC-20 transfer for tokens, a plain value
// transfer for the chain's native asset (1Click marks those by omitting the contract
// address). After the transfer, the deposit tx hash is forwarded to the backend best-effort -
// the 1Click docs' optional accelerator; settlement does not depend on it.
const usePayFromWallet = (
	token: INearIntentsToken | null,
	committed: INearIntentsQuoteInfo | null
) => {
	const dispatch = useDispatch()
	const [walletError, setWalletError] = useState('')

	const canPayFromWallet = Boolean(
		token && EVM_CHAIN_IDS[token.blockchain] && (window as any).ethereum
	)

	const payFromWallet = async () => {
		if (!token || !committed?.depositAddress) return

		setWalletError('')
		try {
			const { ethereum } = window as any
			const chainId = EVM_CHAIN_IDS[token.blockchain]

			try {
				await ethereum.request({
					method: 'wallet_switchEthereumChain',
					params: [{ chainId }],
				})
			} catch (switchError: any) {
				// 4902: the wallet has never seen this chain. We have no RPC details to offer it,
				// so the payer adds the network themselves and the QR path still works meanwhile.
				if (switchError?.code === 4902) {
					throw new Error(`Add the ${token.blockchain} network to your wallet first`)
				}
				throw switchError
			}

			// wallet_switchEthereumChain can resolve before the injected provider reports the new
			// chain, so building the provider immediately would send on the OLD network. Poll
			// eth_chainId until the wallet is actually on the target chain before sending.
			const target = String(chainId).toLowerCase()
			let current = ''
			for (let i = 0; i < 25; i += 1) {
				current = String(await ethereum.request({ method: 'eth_chainId' })).toLowerCase()
				if (current === target) break
				await new Promise((resolve) => setTimeout(resolve, 200))
			}
			if (current !== target) {
				throw new Error(`Switch your wallet to the ${token.blockchain} network to pay from it`)
			}

			const provider = new ethers.BrowserProvider(ethereum)
			const signer = await provider.getSigner()
			const amount = BigInt(committed.amountIn)

			let tx
			if (token.contractAddress) {
				const erc20 = new ethers.Contract(
					token.contractAddress,
					['function transfer(address to, uint256 amount) returns (bool)'],
					signer
				)

				tx = await erc20.transfer(committed.depositAddress, amount)
			} else {
				tx = await signer.sendTransaction({ to: committed.depositAddress, value: amount })
			}

			if (tx?.hash) {
				submitNearIntentsDepositTxHash(committed.depositAddress, tx.hash)
					.catch(() => {})
			}

			dispatch(onOpenNotification({
				message: 'Transfer sent - waiting for settlement',
				notificationType: 'info',
			}))
		} catch (er: any) {
			setWalletError(er?.message ?? 'Wallet transfer failed')
		}
	}

	return { canPayFromWallet, payFromWallet, walletError }
}

export default usePayFromWallet
