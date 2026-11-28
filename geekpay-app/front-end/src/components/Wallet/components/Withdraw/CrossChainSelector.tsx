import FilterListIcon from '@mui/icons-material/FilterList'
import SearchIcon from '@mui/icons-material/Search'
import { IconButton, Tooltip } from '@mui/material'
import { useMetaMask } from 'metamask-react'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ProtocolEnumType } from 'redux/invoice/types'
import { fetchTokensRequest } from 'redux/nearIntents/reducer'
import { selectNearIntents } from 'redux/nearIntents/selectors'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import {
	INearIntentsToken,
	requestNearIntentsUserSwapQuote,
} from 'services/nearIntents'
import { Input } from 'share'
import { CryptoIcon } from './TokenIcon'

const CHAIN_NAMES: Record<string, string> = {
	eth: 'Ethereum',
	bsc: 'BNB Smart Chain',
	near: 'NEAR Protocol',
	pol: 'Polygon',
	tron: 'TRON',
	sol: 'Solana',
	btc: 'Bitcoin',
	arb: 'Arbitrum',
	base: 'Base',
	op: 'Optimism',
	avax: 'Avalanche',
	ton: 'TON',
	xrp: 'XRP Ledger',
	doge: 'Dogecoin',
	zec: 'Zcash',
}

const getChainName = (chain: string): string =>
	CHAIN_NAMES[chain.toLowerCase()] ?? chain.toUpperCase()

/** Chains that use a standard 0x EVM address */
const EVM_CHAINS = new Set(['eth', 'bsc', 'pol', 'arb', 'base', 'op', 'avax', 'linea', 'zksync', 'scroll', 'gnosis', 'celo', 'aurora'])

export const getChainAddressType = (chain: string): 'evm' | 'near' | 'tron' | null => {
	const c = chain.toLowerCase()
	if (EVM_CHAINS.has(c)) return 'evm'
	if (c === 'near') return 'near'
	if (c === 'tron') return 'tron'
	return null
}

// ProtocolEnumType.POLYGON = 'polygon', but 1click uses 'pol'
const PROTOCOL_TO_BLOCKCHAIN: Partial<Record<ProtocolEnumType, string>> = {
	[ProtocolEnumType.NEAR]: 'near',
	[ProtocolEnumType.ETH]: 'eth',
	[ProtocolEnumType.BSC]: 'bsc',
	[ProtocolEnumType.POLYGON]: 'pol',
	[ProtocolEnumType.TRON]: 'tron',
}

const NATIVE_TOKEN_SYMBOLS: Partial<Record<WalletAccountBalanceToken, string>> = {
	[WalletAccountBalanceToken.NEAR]: 'NEAR',
	[WalletAccountBalanceToken.ETH]: 'ETH',
	[WalletAccountBalanceToken.TRON]: 'TRX',
	[WalletAccountBalanceToken.BSC_BNB]: 'BNB',
	[WalletAccountBalanceToken.POLYGON_MATIC]: 'POL',
}

export const findOriginToken = (
	invoiceToken: WalletAccountBalanceToken,
	protocol: ProtocolEnumType,
	tokens: INearIntentsToken[]
): INearIntentsToken | null => {
	const blockchain = PROTOCOL_TO_BLOCKCHAIN[protocol]
	if (!blockchain) return null

	const chainTokens = tokens.filter((t) => t.blockchain === blockchain)

	const nativeSymbol = NATIVE_TOKEN_SYMBOLS[invoiceToken]
	if (nativeSymbol) {
		return (
			chainTokens.find((t) => t.symbol.toUpperCase() === nativeSymbol.toUpperCase()) ?? null
		)
	}

	return (
		chainTokens.find(
			(t) =>
				t.contractAddress &&
				t.contractAddress.toLowerCase() === invoiceToken.toLowerCase()
		) ?? null
	)
}

export const toBaseUnits = (amount: number, decimals: number): string => {
	const [intPart, decPart = ''] = amount.toString().split('.')
	const paddedDec = decPart.padEnd(decimals, '0').slice(0, decimals)
	return (BigInt(intPart) * 10n ** BigInt(decimals) + BigInt(paddedDec || '0')).toString()
}

export interface CrossChainSelection {
	token: INearIntentsToken | null
	recipient: string
	originToken: INearIntentsToken | null
}

interface CrossChainSelectorProps {
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
	walletAccount: string
	protocol: ProtocolEnumType
	onSelectionChange: (selection: CrossChainSelection) => void
	// 'withdraw' (default) keeps the original behaviour: an origin token is required, its own
	// EXACT_INPUT dry quote previews what arrives. 'pay' turns the component into a pure
	// asset picker + address input for the Intents payment flow - there is no origin token
	// (the picked asset IS the origin) and the pay modal runs its own EXACT_OUTPUT quote, so
	// the built-in preview stays off. The address is the refund address on the picked chain,
	// prefilled by the same per-chain logic.
	mode?: 'withdraw' | 'pay'
	// In 'pay' mode the address is the payer's refund address; a withdrawal reuses the same
	// picker but the address is the contractor's payout destination, so it overrides the label.
	recipientLabelPrefix?: string
}

const CrossChainSelector: React.FC<CrossChainSelectorProps> = ({
	invoiceToken,
	totalAmount,
	walletAccount,
	protocol,
	onSelectionChange,
	mode = 'withdraw',
	recipientLabelPrefix = 'Refund address on',
}) => {
	const dispatch = useDispatch()
	const { tokens, isLoadingTokens, tokensError } = useSelector(selectNearIntents)
	const { account: evmAccount } = useMetaMask()

	const getPrefillForChain = useCallback(
		(chain: string): string => {
			switch (getChainAddressType(chain)) {
				case 'evm': return evmAccount ?? ''
				case 'near': return walletAccount ?? ''
				case 'tron': return window.tronWeb?.defaultAddress?.base58 ?? ''
				default: return ''
			}
		},
		[evmAccount, walletAccount]
	)

	const [selectedChain, setSelectedChain] = useState<string | null>(null)
	const [isChainPickerOpen, setIsChainPickerOpen] = useState(false)
	const [search, setSearch] = useState('')

	const toggleChainPicker = useCallback(() => {
		setIsChainPickerOpen((v) => !v)
		setSearch('')
	}, [])
	const [selectedToken, setSelectedToken] = useState<INearIntentsToken | null>(null)
	const [recipient, setRecipient] = useState('')
	const recipientWasEditedRef = useRef(false)
	const [quoteAmountOut, setQuoteAmountOut] = useState('')
	const [quoteAmountOutUsd, setQuoteAmountOutUsd] = useState('')
	const [quoteError, setQuoteError] = useState<string | null>(null)
	const [isQuoteLoading, setIsQuoteLoading] = useState(false)
	const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

	useEffect(() => {
		if (tokens.length === 0 && !isLoadingTokens) {
			dispatch(fetchTokensRequest())
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	const originToken = useMemo(
		() => findOriginToken(invoiceToken, protocol, tokens),
		[invoiceToken, protocol, tokens]
	)

	const allChains = useMemo(
		() => [...new Set(tokens.map((t) => t.blockchain))].sort(),
		[tokens]
	)

	const filteredTokens = useMemo(() => {
		let list = [...tokens]
		if (selectedChain) {
			list = list.filter((t) => t.blockchain === selectedChain)
		}
		if (!isChainPickerOpen && search.trim()) {
			const q = search.toLowerCase()
			list = list.filter((t) => t.symbol.toLowerCase().includes(q))
		}
		if (originToken) {
			list = list.filter((t) => t.assetId !== originToken.assetId)
		}
		return list
	}, [tokens, selectedChain, search, isChainPickerOpen, originToken])

	const filteredChains = useMemo(() => {
		if (!search.trim()) return allChains
		const q = search.toLowerCase()
		return allChains.filter(
			(chain) =>
				chain.toLowerCase().includes(q) ||
				getChainName(chain).toLowerCase().includes(q)
		)
	}, [allChains, search])

	// Notify parent when selection changes
	useEffect(() => {
		onSelectionChange({ token: selectedToken, recipient, originToken })
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [selectedToken, recipient, originToken])

	// Debounced dry quote
	useEffect(() => {
		setQuoteAmountOut('')
		setQuoteAmountOutUsd('')
		setQuoteError(null)

		if (mode !== 'withdraw' || !selectedToken || !recipient.trim() || !originToken) return

		if (debounceRef.current) clearTimeout(debounceRef.current)

		debounceRef.current = setTimeout(async () => {
			setIsQuoteLoading(true)
			try {
				const result = await requestNearIntentsUserSwapQuote({
					dry: true,
					originAsset: originToken.assetId,
					destinationAsset: selectedToken.assetId,
					amount: toBaseUnits(totalAmount, originToken.decimals),
					refundTo: walletAccount,
					recipient,
				})
				setQuoteAmountOut(result.quote.amountOutFormatted)
				setQuoteAmountOutUsd(result.quote.amountOutUsd)
			} catch (e) {
				setQuoteAmountOut('')
				setQuoteError((e as Error).message ?? 'Failed to fetch quote')
			} finally {
				setIsQuoteLoading(false)
			}
		}, 500)

		return () => {
			if (debounceRef.current) clearTimeout(debounceRef.current)
		}
	}, [selectedToken, recipient, originToken, totalAmount, walletAccount])

	const handleRecipientChange = useCallback((value: string) => {
		recipientWasEditedRef.current = true
		setRecipient(value)
	}, [])

	const handleTokenSelect = useCallback((token: INearIntentsToken) => {
		setSelectedToken((prev) => {
			if (prev?.assetId === token.assetId) {
				setRecipient('')
				recipientWasEditedRef.current = false
				return null
			}
			if (prev?.blockchain !== token.blockchain) {
				const prefill = getPrefillForChain(token.blockchain)
				setRecipient(prefill)
				recipientWasEditedRef.current = false
			} else if (!prev) {
				// first selection
				if (!recipientWasEditedRef.current) {
					const prefill = getPrefillForChain(token.blockchain)
					setRecipient(prefill)
				}
			}
			return token
		})
		setQuoteAmountOut('')
		setQuoteAmountOutUsd('')
	}, [getPrefillForChain])

	if (mode === 'withdraw' && !isLoadingTokens && tokens.length > 0 && !originToken) {
		return (
			<p className="cross-chain-selector__unavailable text-medium">
				Cross-chain swap is not available for this token.
			</p>
		)
	}

	return (
		<div className="cross-chain-selector">
			{/* Search row with chain filter button */}
			<div className="cross-chain-selector__search-row">
				<Input
					label={
						<>
							<SearchIcon fontSize="small" />
							{isChainPickerOpen ? 'Search chains' : 'Search tokens'}
						</>
					}
					value={search}
					onChange={setSearch}
				/>
				<Tooltip title={selectedChain ? `Chain: ${getChainName(selectedChain)}` : 'Filter by chain'}>
					<IconButton
						size="small"
						onClick={toggleChainPicker}
						className={`cross-chain-selector__chain-btn${isChainPickerOpen || selectedChain ? ' cross-chain-selector__chain-btn--active' : ''}`}
					>
						{selectedChain
							? <span className="cross-chain-selector__chain-badge">{selectedChain.toUpperCase()}</span>
							: <FilterListIcon fontSize="small" />}
					</IconButton>
				</Tooltip>
			</div>

			{/* Chain picker (replaces token list when open) */}
			{isChainPickerOpen ? (
				<div className="cross-chain-selector__token-list">
					{isLoadingTokens && <p className="text-medium">Loading chains...</p>}
					{!search.trim() && (
						<button
							type="button"
							className={`token-list-item${!selectedChain ? ' token-list-item--selected' : ''}`}
							onClick={() => {
								setSelectedChain(null)
								setSelectedToken(null)
								setIsChainPickerOpen(false)
								setSearch('')
							}}
						>
							<span className="token-list-item__symbol">All chains</span>
						</button>
					)}
					{filteredChains.map((chain) => (
						<button
							key={chain}
							type="button"
							className={`token-list-item${selectedChain === chain ? ' token-list-item--selected' : ''}`}
							onClick={() => {
								setSelectedChain(chain)
								setSelectedToken(null)
								setIsChainPickerOpen(false)
								setSearch('')
							}}
						>
							<CryptoIcon symbol={chain} size={17} className="token-list-item__icon" />
							<span className="token-list-item__symbol">{getChainName(chain)}</span>
							<span className="token-list-item__chain">{chain.toUpperCase()}</span>
						</button>
					))}
					{!isLoadingTokens && filteredChains.length === 0 && (
						<p className="text-medium">No chains found.</p>
					)}
				</div>
			) : (
				<>
				{/* Token list */}
				<div className="cross-chain-selector__token-list">
					{isLoadingTokens && <p className="text-medium">Loading tokens...</p>}
					{tokensError && <p className="text-medium cross-chain-selector__error">{tokensError}</p>}
					{!isLoadingTokens &&
						filteredTokens.map((token) => (
							<button
								key={token.assetId}
								type="button"
								className={`token-list-item${
									selectedToken?.assetId === token.assetId ? ' token-list-item--selected' : ''
								}`}
								onClick={() => handleTokenSelect(token)}
						>
							<CryptoIcon symbol={token.symbol} size={17} className="token-list-item__icon"/>
							<span className="token-list-item__symbol">{token.symbol}</span>
							<span className="token-list-item__chain">{token.blockchain.toUpperCase()}</span>
							<span className="token-list-item__price">${token.price.toFixed(4)}</span>
							</button>
						))}
					{!isLoadingTokens && filteredTokens.length === 0 && !tokensError && (
						<p className="text-medium">No tokens found.</p>
					)}
				</div>

				{/* Recipient address */}
				{selectedToken && (
					<div className="cross-chain-selector__recipient">
						<Input
							label={mode === 'pay'
								? `${recipientLabelPrefix} ${selectedToken.blockchain.toUpperCase()}`
								: `Your ${selectedToken.blockchain.toUpperCase()} destination address`}
							value={recipient}
						onChange={handleRecipientChange}
							placeholder={`Address on ${selectedToken.blockchain.toUpperCase()}`}
							className="cross-chain-selector__recipient-input"
						/>
					</div>
				)}

				{/* Quote preview */}
				{mode === 'withdraw' && selectedToken && recipient.trim() && (
					<div className="cross-chain-selector__quote">
						{isQuoteLoading && <p className="text-medium">Calculating rate...</p>}
						{!isQuoteLoading && quoteError && (
							<p className="text-medium cross-chain-selector__error">{quoteError}</p>
						)}
						{!isQuoteLoading && !quoteError && quoteAmountOut && (
							<p className="text-medium">
								You will receive ~<strong>
									{quoteAmountOut} {selectedToken.symbol}
								</strong>
								{quoteAmountOutUsd && (
									<span className="cross-chain-selector__quote-usd"> (~${parseFloat(quoteAmountOutUsd).toFixed(2)})</span>
								)}
							</p>
						)}
					</div>
				)}
				</>
			)}
		</div>
	)
}

export default CrossChainSelector
