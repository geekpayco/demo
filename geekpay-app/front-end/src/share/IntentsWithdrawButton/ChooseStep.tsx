import React, { useState } from 'react'

import buttonSettings from 'constants/buttonSettings'
import { ProtocolEnumType } from 'redux/invoice/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import { INearIntentsQuoteInfo, INearIntentsToken } from 'services/nearIntents'
import { Button } from 'share'
import CrossChainSelector, {
	CrossChainSelection,
	getChainAddressType,
} from 'components/Wallet/components/Withdraw/CrossChainSelector'
import ConfidentialToggle from 'share/IntentsPayButton/ConfidentialToggle'
// The selector's styles ride along in the withdraw flow's stylesheet.
import 'components/Wallet/components/Withdraw/index.scss'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonSettings

interface IChooseStepProps {
	totalAmount: number
	token: INearIntentsToken | null
	recipient: string
	confidential: boolean
	preview: INearIntentsQuoteInfo | null
	isLoading: boolean
	onSelectionChange: (selection: CrossChainSelection) => void
	onConfidentialChange: (value: boolean) => void
	onGetPreview: () => void
	onCommit: () => void
	// Copy differs per flow (withdrawal vs refund); the step itself is identical.
	intro?: string
	commitLabel?: string
}

// Step one of a treasury payout (withdrawal or refund): pick the payout asset and chain, and the
// address to receive on. The selector is the pay modal's, in 'pay' mode - a pure asset picker
// plus a per-chain address that prefills from the connected wallet.
const ChooseStep: React.FC<IChooseStepProps> = ({
	totalAmount,
	token,
	recipient,
	confidential,
	preview,
	isLoading,
	onSelectionChange,
	onConfidentialChange,
	onGetPreview,
	onCommit,
	intro = 'Withdraw to any supported token on any chain. You receive the invoiced amount - the quote includes conversion, and GeekPay pays the network fee.',
	commitLabel = 'Sign & withdraw',
}) => {
	// A payout to a chain the selector cannot prefill an address for goes to a hand-entered
	// address GeekPay cannot verify - warn, and make the contractor confirm they control it,
	// since a wrong address is unrecoverable.
	const [acknowledged, setAcknowledged] = useState(false)
	const needsWarning = Boolean(token && getChainAddressType(token.blockchain) === null)

	return (
		<>
			<p className="text-small text-grey m-b-half">{intro}</p>
			<CrossChainSelector
				mode="pay"
				invoiceToken={WalletAccountBalanceToken.USD_NEAR}
				totalAmount={totalAmount}
				walletAccount=""
				protocol={ProtocolEnumType.NOT_DEFINED}
				recipientLabelPrefix="Your payout address on"
				onSelectionChange={onSelectionChange}
			/>

			<ConfidentialToggle
				checked={confidential}
				noun="payout"
				onChange={onConfidentialChange}
			/>

			{preview ? (
				<p className="text-small m-t-half">
					You receive <b>{preview.amountOutFormatted} {token?.symbol}</b> on{' '}
					{token?.blockchain} · ~{preview.timeEstimate}s
				</p>
			) : null}

			{needsWarning ? (
				<label className="text-small text-grey m-t-half flex align-items-start">
					<input
						type="checkbox"
						checked={acknowledged}
						onChange={(e) => setAcknowledged(e.target.checked)}
						className="m-r-quarter"
					/>
					<span>
						GeekPay cannot verify this address on {token?.blockchain}. Make sure you
						control it - funds sent to a wrong address cannot be recovered.
					</span>
				</label>
			) : null}

			<div className="flex justify-end m-t">
				{preview ? (
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						variant={CONTAINED}
						onClick={onCommit}
						disabled={isLoading || (needsWarning && !acknowledged)}
					>
						{commitLabel}
					</Button>
				) : (
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						variant={CONTAINED}
						onClick={onGetPreview}
						disabled={!token || !recipient || isLoading}
					>
						Get quote
					</Button>
				)}
			</div>
		</>
	)
}

export default ChooseStep
