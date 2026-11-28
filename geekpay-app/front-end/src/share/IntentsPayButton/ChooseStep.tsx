import React from 'react'

import buttonSettings from 'constants/buttonSettings'
import { ProtocolEnumType } from 'redux/invoice/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import { INearIntentsQuoteInfo, INearIntentsToken } from 'services/nearIntents'
import { Button } from 'share'
import CrossChainSelector, {
	CrossChainSelection,
} from 'components/Wallet/components/Withdraw/CrossChainSelector'
import ConfidentialToggle from './ConfidentialToggle'
// The selector's styles ride along in the withdraw flow's stylesheet; without this import
// they only load once a Withdraw component has mounted somewhere.
import 'components/Wallet/components/Withdraw/index.scss'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonSettings

interface IChooseStepProps {
	totalAmount: number
	walletAccount: string
	token: INearIntentsToken | null
	refundTo: string
	confidential: boolean
	preview: INearIntentsQuoteInfo | null
	isLoading: boolean
	onSelectionChange: (selection: CrossChainSelection) => void
	onConfidentialChange: (value: boolean) => void
	onGetPreview: () => void
	onCommit: () => void
}

// Step one of the Intents payment: pick any supported asset on any chain and give a refund
// address on it. The selector is the same one the withdrawal flow uses, in 'pay' mode - so a
// chain change re-prefills the address with the right wallet for that chain, and the invoice
// side (USD, no chain) stays out of the picture.
const ChooseStep: React.FC<IChooseStepProps> = ({
	totalAmount,
	walletAccount,
	token,
	refundTo,
	confidential,
	preview,
	isLoading,
	onSelectionChange,
	onConfidentialChange,
	onGetPreview,
	onCommit,
}) => (
	<>
		<p className="text-small text-grey m-b-half">
			Pay with any supported token on any chain. The contractor receives the invoiced
			amount - the quote includes conversion.
		</p>
		<CrossChainSelector
			mode="pay"
			invoiceToken={WalletAccountBalanceToken.USD_NEAR}
			totalAmount={totalAmount}
			walletAccount={walletAccount}
			protocol={ProtocolEnumType.NOT_DEFINED}
			onSelectionChange={onSelectionChange}
		/>

		<ConfidentialToggle
			checked={confidential}
			noun="payment"
			onChange={onConfidentialChange}
		/>

		{preview ? (
			<p className="text-small m-t-half">
				You pay <b>{preview.amountInFormatted} {token?.symbol}</b> on{' '}
				{token?.blockchain} · contractor receives{' '}
				<b>{preview.amountOutFormatted} USDC</b> · ~{preview.timeEstimate}s
			</p>
		) : null}

		<div className="flex justify-end m-t">
			{preview ? (
				<Button
					type="button"
					buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
					variant={CONTAINED}
					onClick={onCommit}
					disabled={isLoading}
				>
					Get deposit address
				</Button>
			) : (
				<Button
					type="button"
					buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
					variant={CONTAINED}
					onClick={onGetPreview}
					disabled={!token || !refundTo || isLoading}
				>
					Get quote
				</Button>
			)}
		</div>
	</>
)

export default ChooseStep
