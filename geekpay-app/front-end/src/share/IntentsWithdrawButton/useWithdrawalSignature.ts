import { ethers } from 'ethers'
import { useState } from 'react'

import { USER_PROTOCOL } from 'constants/localStorageKeys'
import { useWalletSelector } from 'context/WalletSelectorContext'
import { ProtocolEnumType } from 'redux/invoice/types'

// ===========================================================================================
// DO NOT MERGE - untested spike (NEAR / TRON signing).
// The EVM (EIP-712) path is the proven one. The NEAR (NEP-413) and TRON (TronLink) branches
// are NOT yet validated against real wallet signatures - the message must be reproduced
// byte-for-byte by withdrawal-auth.service on the backend. Validate a real-wallet round trip
// before this authorizes real treasury withdrawals.
// ===========================================================================================

// The EIP-712 authorization the backend verifies before moving treasury funds. Domain and
// types mirror withdrawal-auth.service.ts exactly - any drift makes every signature fail
// verification. The domain carries no chainId on purpose: the same wallet key signs
// whatever network it is on, and the destination chain is part of the signed message.
const DOMAIN = { name: 'GeekPay Withdrawal', version: '1' }
const TYPES = {
	Withdrawal: [
		{ name: 'invoiceId', type: 'string' },
		{ name: 'destinationAsset', type: 'string' },
		{ name: 'recipient', type: 'string' },
		{ name: 'deadline', type: 'uint256' },
	],
}

// NEAR and TRON sign this exact string; buildWithdrawalMessage on the backend must produce the
// identical bytes. The NEP-413 recipient tag must also match the backend's nearIntentsSignatureRecipient.
const NEP413_RECIPIENT = process.env.REACT_APP_NEAR_INTENTS_RECIPIENT ?? 'geekpay.app'
const buildMessage = (p: {
	invoiceId: string
	destinationAsset: string
	recipient: string
	deadline: number
}): string =>
	[
		'GeekPay withdrawal',
		`invoice: ${p.invoiceId}`,
		`asset: ${p.destinationAsset}`,
		`recipient: ${p.recipient}`,
		`deadline: ${p.deadline}`,
	].join('\n')

// The backend accepts a signature for ten minutes; five keeps a comfortable margin against
// clock skew without leaving a long replay window.
const SIGNATURE_VALIDITY_MS = 5 * 60_000

export type WithdrawalSignatureType = 'EVM' | 'NEAR' | 'TRON'

export interface WithdrawalAuthorization {
	deadline: number
	signature: string
	signatureType: WithdrawalSignatureType
	publicKey?: string
	nonce?: string
}

interface SignParams {
	invoiceId: string
	destinationAsset: string
	recipient: string
}

const useWithdrawalSignature = () => {
	const { selector } = useWalletSelector()
	const [isSigning, setIsSigning] = useState(false)
	const [signError, setSignError] = useState('')

	// EVM (EIP-712) - the proven path.
	const signEvm = async (params: SignParams, deadline: number): Promise<WithdrawalAuthorization | null> => {
		const { ethereum } = window as unknown as { ethereum?: unknown }
		if (!ethereum) {
			setSignError('Connect a wallet to authorize the withdrawal')

			return null
		}
		const provider = new ethers.BrowserProvider(ethereum as ethers.Eip1193Provider)
		const signer = await provider.getSigner()
		const signature = await signer.signTypedData(DOMAIN, TYPES, { ...params, deadline })

		return { deadline, signature, signatureType: 'EVM' }
	}

	// NEAR (NEP-413) via wallet-selector's signMessage - a 32-byte nonce, a stable recipient tag.
	const signNear = async (params: SignParams, deadline: number): Promise<WithdrawalAuthorization | null> => {
		if (!selector) {
			setSignError('Connect a NEAR wallet to authorize the withdrawal')

			return null
		}
		const wallet = await selector.wallet()
		if (!wallet.signMessage) {
			setSignError('This NEAR wallet cannot sign messages')

			return null
		}
		const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(32)))
		const signed = await wallet.signMessage({
			message: buildMessage({ ...params, deadline }),
			recipient: NEP413_RECIPIENT,
			nonce,
		})
		if (!signed) {
			setSignError('Signature was rejected')

			return null
		}

		return {
			deadline,
			signature: signed.signature,
			signatureType: 'NEAR',
			publicKey: signed.publicKey,
			nonce: nonce.toString('base64'),
		}
	}

	// TRON (TronLink) - signMessageV2 over the same message string.
	const signTron = async (params: SignParams, deadline: number): Promise<WithdrawalAuthorization | null> => {
		const { tronWeb } = window
		if (!tronWeb?.defaultAddress?.base58) {
			setSignError('Connect a TRON wallet to authorize the withdrawal')

			return null
		}
		const signature: string = await tronWeb.trx.signMessageV2(buildMessage({ ...params, deadline }))

		return { deadline, signature, signatureType: 'TRON' }
	}

	const signWithdrawal = async (params: SignParams): Promise<WithdrawalAuthorization | null> => {
		const protocol = localStorage.getItem(USER_PROTOCOL)
		const deadline = Date.now() + SIGNATURE_VALIDITY_MS

		setIsSigning(true)
		setSignError('')
		try {
			if (protocol === ProtocolEnumType.NEAR) {
				return await signNear(params, deadline)
			}
			if (protocol === ProtocolEnumType.TRON) {
				return await signTron(params, deadline)
			}

			return await signEvm(params, deadline)
		} catch (error) {
			setSignError((error as Error).message ?? 'Signature was rejected')

			return null
		} finally {
			setIsSigning(false)
		}
	}

	return { signWithdrawal, isSigning, signError }
}

export default useWithdrawalSignature
