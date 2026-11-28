import app_config from 'config/app_config'
import buttonStyles from 'constants/buttonSettings'
import {
	PREVENT_UNLOAD,
	USER_PROTOCOL,
	WITHDRAW_PROPS,
} from 'constants/localStorageKeys'
import { TRANSACTION_TITLES_TO } from 'constants/transactionTitles'

import { useWalletSelector } from 'context/WalletSelectorContext'
import { ethers } from 'ethers'
import { useMetaMask } from 'metamask-react'
import { providers } from 'near-api-js'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { updateInvoiceStatusRequest } from 'redux/invoice/reducer'
import {
	ContractEnumType,
	OperationEnumType,
	ProtocolEnumType,
} from 'redux/invoice/types'
import { onOpenNotification } from 'redux/notification/reducer'
import { selectUser } from 'redux/user/selectors'
import { resetWalletAccount } from 'redux/walletAccount/reducer'
import { selectWalletAccount } from 'redux/walletAccount/selectors'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import { resetWithdraw, sendWithdrawRequest } from 'redux/withdraw/reducer'
import { selectWithdraw } from 'redux/withdraw/selectors'
import { selectInvoice } from 'redux/invoice/selectors'
import {
	Button,
	Modal,
	Section,
	TextCopy,
	TransactionProgress,
	TransactionSuccess,
	ViewOnExplorer,
} from 'share'
import {
	requestNearIntentsUserSwapQuote,
	submitNearIntentsDepositTxHash,
} from 'services/nearIntents'
import type { INearIntentsToken } from 'services/nearIntents'
import { getProtocolByToken, tokenSymbols } from 'utils/invoiceUtils'
import Abi from 'utils/eth/abi'
import {
	ftTransferWithStorageDeposit,
	ftWithdrawCall,
	getTransactionResult,
	getWalletInfo,
} from 'utils/nearUtils'
import { Wallet } from 'utils/nearWallet'
import { getTransactionDetails } from 'utils/transactions'
import TronAbi from 'utils/tron/abi'
import { getFormattedAccount } from 'utils/userUtils'
import {
	getMetaMaskContractByProtocol,
	getTronTransactionInfo,
	getWalletIconByProtocol,
	getWalletNameByProtocol,
	connectWalletByProtocol,
	updateBalance,
	ERC20Protocols,
	walletList,
	getWeb3Provider,
	getUserProtocol,
	isNativeWalletAccountBalanceEmpty,
	onCatchForWalletExtension,
} from 'utils/wallets'
import { parse } from 'uuid'
import CrossChainSelector, { toBaseUnits } from './CrossChainSelector'
import type { CrossChainSelection } from './CrossChainSelector'

import './index.scss'

export interface IWithdrawProps {
	invoiceId: string
	totalAmount: string
	transactionHash?: string
	gasUsed?: number
	gasPrice?: number
}

const { PRIMARY, SECONDARY, MEDIUM_H, SMALL_H, CONTAINED, MARGIN_LEFT } =
	buttonStyles

interface IWithdrawRequired {
	contract: string | null
	accountId: string | null | undefined
	invoiceId: string
	invoiceStatus: string
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
}

interface IWithdrawOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
}

interface IWithdraw extends IWithdrawRequired, IWithdrawOptional {}

// All URL params owned by this component's redirect flow (NEAR browser wallet)
const formatAmountOut = (v: string | null): string | null =>
	v ? String(parseFloat(parseFloat(v).toFixed(6))) : null

const NEAR_REDIRECT_PARAMS = [
	'transactionHashes',
	'errorCode',
	'errorMessage',
	'cross_chain',
	'cross_chain_invoice',
	'cross_chain_token',
	'cross_chain_origin',
	'cross_chain_recipient',
	'cross_chain_step',
	'cross_chain_amount_out',
	'withdrawal_hash',
	'deposit_addr',
] as const

interface CrossChainTransferStepProps {
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
	protocol: ProtocolEnumType
	selectedToken: INearIntentsToken | null
	amountOut: string | null
	amountOutUsd: string | null
	depositAddress: string | null
	recipient: string
	transactionHash: string | null
	onSignTransfer: () => void
}

const CrossChainTransferStep: React.FC<CrossChainTransferStepProps> = ({
	invoiceToken,
	totalAmount,
	protocol,
	selectedToken,
	amountOut,
	amountOutUsd,
	depositAddress,
	recipient,
	transactionHash,
	onSignTransfer,
}) => (
	<Section className="selective-list__item cross-chain-transfer-step">
		<h2 className="h2 m-b-half">Step 2: Sign the swap transaction</h2>
		<p className="text-medium m-b-half text-dark-grey">
			Send your <strong>{tokenSymbols[invoiceToken]}</strong> to the swap
			service. It will be converted to{' '}
			<strong>
				{selectedToken?.symbol}
				{selectedToken?.blockchain ? ` (${selectedToken.blockchain})` : ''}
			</strong>
			.
		</p>
		<div className="cross-chain-details">
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">You send</span>
				<span className="text-medium bold">
					{totalAmount} {tokenSymbols[invoiceToken]}
				</span>
			</div>
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">You receive</span>
				<span className="text-medium bold ws-nowrap">
					{amountOut
						? `${formatAmountOut(amountOut)} ${selectedToken?.symbol ?? ''}`
						: selectedToken?.symbol ?? ''}
					{amountOutUsd && (
						<span className="cross-chain-details__usd">
							{' '}
							(~${parseFloat(amountOutUsd).toFixed(2)})
						</span>
					)}
				</span>
			</div>
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">Deposit to</span>
				<TextCopy
					text={depositAddress!}
					className="bold copy-button-left text-medium"
				/>
			</div>
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">Receiver</span>
				<TextCopy
					text={recipient}
					className="bold copy-button-left text-medium"
				/>
			</div>
		</div>
		{transactionHash && (
			<div className="cross-chain-withdrawal-success">
				<p>Withdrawal successful:</p>
				<ViewOnExplorer protocol={protocol} transactionHash={transactionHash}>
					View on Explorer
				</ViewOnExplorer>
			</div>
		)}
		<Button
			type="button"
			buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
			variant={CONTAINED}
			onClick={onSignTransfer}
		>
			Sign &amp; Send
		</Button>
	</Section>
)

interface CrossChainCompleteProps {
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
	selectedToken: INearIntentsToken | null
	amountOut: string | null
	amountOutUsd: string | null
	depositAddress: string | null
	recipient: string
	transferTxHash: string | null
	protocol: ProtocolEnumType
	onDone: () => void
}

const CrossChainComplete: React.FC<CrossChainCompleteProps> = ({
	invoiceToken,
	totalAmount,
	selectedToken,
	amountOut,
	amountOutUsd,
	depositAddress,
	recipient,
	transferTxHash,
	protocol,
	onDone,
}) => (
	<Section className="selective-list__item cross-chain-transfer-step">
		<h2 className="h2 m-b-half">Transfer Submitted!</h2>
		<p className="text-medium m-b-half text-dark-grey">
			Your <strong>{tokenSymbols[invoiceToken]}</strong> has been sent to the
			swap service. The conversion to{' '}
			<strong>
				{selectedToken?.symbol}
				{selectedToken?.blockchain ? ` (${selectedToken.blockchain})` : ''}
			</strong>{' '}
			is now in progress.
		</p>
		<div className="cross-chain-details">
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">Sent</span>
				<span className="text-medium bold">
					{totalAmount} {tokenSymbols[invoiceToken]}
				</span>
			</div>
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">Receiving</span>
				<span className="text-medium bold">
					{amountOut
						? `${formatAmountOut(amountOut)} ${selectedToken?.symbol ?? ''}`
						: selectedToken?.symbol ?? ''}
					{amountOutUsd && (
						<span className="cross-chain-details__usd">
							{' '}
							(~${parseFloat(amountOutUsd).toFixed(2)})
						</span>
					)}
				</span>
			</div>
			<div className="cross-chain-details__row">
				<span className="cross-chain-details__label">Recipient</span>
				<TextCopy
					text={recipient}
					className="bold copy-button-left text-medium"
				/>
			</div>
		</div>
		{transferTxHash && (
			<div className="cross-chain-withdrawal-success">
				<p>Transfer successful:</p>
				<ViewOnExplorer protocol={protocol} transactionHash={transferTxHash}>
					View on Explorer
				</ViewOnExplorer>
			</div>
		)}
		<a
			href={`https://explorer.near-intents.org/transactions/${depositAddress}`}
			target="_blank"
			rel="noreferrer"
			className="cross-chain-explorer-link"
		>
			Track on Near Intents Explorer
		</a>
		<Button
			type="button"
			buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
			variant={CONTAINED}
			onClick={onDone}
		>
			Done
		</Button>
	</Section>
)

interface CrossChainSubmittedProps {
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
	selectedToken: INearIntentsToken | null
	amountOut: string | null
	recipient: string
	onClose: () => void
}

const CrossChainSubmitted: React.FC<CrossChainSubmittedProps> = ({
	invoiceToken,
	totalAmount,
	selectedToken,
	amountOut,
	recipient,
	onClose,
}) => (
	<TransactionProgress
		transactionTitles={[
			{ title: 'Sending', key: 'amount' },
			{ title: 'Receiving', key: 'receive' },
			{ title: 'Recipient', key: 'to' },
		]}
		transactionDetails={{
			amount: `${totalAmount} ${tokenSymbols[invoiceToken]}`,
			receive: `${amountOut ? `${formatAmountOut(amountOut)} ` : ''}${
				selectedToken?.symbol ?? ''
			}${selectedToken?.blockchain ? ` (${selectedToken.blockchain})` : ''}`,
			to: (
				<TextCopy
					text={recipient}
					className="bold copy-button-left text-medium"
				/>
			),
		}}
		onCloseCallback={onClose}
	/>
)

const Withdraw: React.FC<IWithdraw> = ({
	contract,
	accountId,
	invoiceId,
	invoiceStatus,
	invoiceToken,
	totalAmount,
	buttonStyle = `${SECONDARY} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
}) => {
	const dispatch = useDispatch()

	const { walletAccount, walletBalances } = useSelector(selectWalletAccount)
	const { user } = useSelector(selectUser)
	const { isUpdateInvoiceStatusComplete } = useSelector(selectInvoice)

	const protocol = getProtocolByToken(invoiceToken)
	const withdrawPropsLocalStorage = localStorage.getItem(WITHDRAW_PROPS)

	// searchParams must be read before useState so detection flags can be used as initializers
	const [searchParams, setSearchParams] = useSearchParams()
	const urlHash = searchParams.get('transactionHashes')
	const urlError = searchParams.get('errorCode')

	// Redirect 1 return: NEAR browser wallet came back after ftWithdrawCall with cross-chain enabled
	const isStep1Return = !!(
		urlHash &&
		searchParams.get('cross_chain') === '1' &&
		searchParams.get('cross_chain_invoice') === invoiceId
	)

	// Redirect 2 return: NEAR browser wallet came back after ftTransferWithStorageDeposit
	const isStep2Return = !!(
		urlHash &&
		searchParams.get('cross_chain_step') === '2' &&
		searchParams.get('cross_chain_invoice') === invoiceId
	)

	const parseCcToken = (key: string): INearIntentsToken | null => {
		try {
			return JSON.parse(searchParams.get(key) ?? '')
		} catch {
			return null
		}
	}

	const [isModalOpen, setIsModalOpen] = useState(isStep1Return || isStep2Return)
	const [isWithdrawDisabled, setWithdrawDisabled] = useState(false)
	const [withdrawProps, setWithdrawProps] = useState(
		withdrawPropsLocalStorage ? JSON.parse(withdrawPropsLocalStorage) : {},
	)
	// Drives what the single modal shows
	type ModalView =
		| 'withdraw'
		| 'cross_chain_transfer'
		| 'cross_chain_submitted'
		| 'cross_chain_complete'
	const [modalView, setModalView] = useState<ModalView>(
		isStep2Return ? 'cross_chain_submitted' : 'withdraw',
	)

	const [transactionHash, setTransactionHash] = useState<string | null>(
		// On NEAR wallet rejection errorCode is set — never restore a stale hash
		urlError
			? null
			: isStep2Return
			? searchParams.get('withdrawal_hash')
			: urlHash ||
			  (withdrawPropsLocalStorage
					? JSON.parse(withdrawPropsLocalStorage)?.transactionHash
					: null) ||
			  null,
	)

	const [isCrossChain, setIsCrossChain] = useState(
		isStep1Return || isStep2Return,
	)
	const [crossChain, setCrossChain] = useState<{
		selectedToken: INearIntentsToken | null
		recipient: string
		originToken: INearIntentsToken | null
		depositAddress: string | null
		amountOut: string | null
		amountOutUsd: string | null
		transferTxHash: string | null
		step: 'idle' | 'pending_transfer' | 'transfer_submitted'
	}>({
		selectedToken:
			isStep1Return || isStep2Return ? parseCcToken('cross_chain_token') : null,
		recipient:
			isStep1Return || isStep2Return
				? searchParams.get('cross_chain_recipient') ?? ''
				: '',
		originToken:
			isStep1Return || isStep2Return
				? parseCcToken('cross_chain_origin')
				: null,
		depositAddress: isStep2Return
			? searchParams.get('deposit_addr') ?? null
			: null,
		amountOut: isStep2Return
			? searchParams.get('cross_chain_amount_out') ?? null
			: null,
		amountOutUsd: null,
		transferTxHash: null,
		step: isStep2Return ? 'pending_transfer' : 'idle',
	})

	const { status, connect, ethereum } = useMetaMask()
	const { modal, selector } = useWalletSelector()

	const withdrawState = useSelector(selectWithdraw)
	const { walletName, walletIcon } = getWalletInfo(selector)

	const changeWallet = async () => {
		await Wallet.signOut(selector, walletAccount)

		dispatch(resetWalletAccount())

		setIsModalOpen(false)
	}

	const clearNearRedirectParams = () => {
		setSearchParams(
			(prev) => {
				NEAR_REDIRECT_PARAMS.forEach((k) => prev.delete(k))
				return prev
			},
			{ replace: true },
		)
	}

	const buildCallbackUrl = (extras: Record<string, string>): string => {
		const url = new URL(window.location.href)
		Object.entries(extras).forEach(([k, v]) => url.searchParams.set(k, v))
		return url.toString()
	}

	const doWithdraw = () => {
		if (accountId && walletAccount !== accountId) {
			dispatch(
				onOpenNotification({
					notificationType: 'error',
					message: `You should use wallet used while payment request was paid:\n${getFormattedAccount(
						accountId,
					)}`,
				}),
			)

			return
		}

		if (
			isNativeWalletAccountBalanceEmpty(
				protocol,
				walletAccount as string,
				walletBalances,
				ethereum,
				dispatch,
			)
		)
			return

		dispatch(sendWithdrawRequest({ invoiceId }))
	}

	const onWithdraw = async () => {
		if (!walletAccount || getUserProtocol(user) !== protocol) {
			await connectWalletByProtocol(
				protocol,
				status,
				user,
				dispatch,
				modal,
				connect,
			)
		} else {
			setIsModalOpen(true)
		}
	}

	const onTransactionSuccessClose = () => {
		localStorage.removeItem(WITHDRAW_PROPS)

		// Strip managed params from URL so they don't persist after the flow completes
		clearNearRedirectParams()

		setWithdrawProps({})
		setTransactionHash(null)
		setIsModalOpen(false)
		setModalView('withdraw')
		setIsCrossChain(false)
		setCrossChain({
			selectedToken: null,
			recipient: '',
			originToken: null,
			depositAddress: null,
			amountOut: null,
			amountOutUsd: null,
			transferTxHash: null,
			step: 'idle',
		})

		dispatch(resetWithdraw())
	}

	const onTransactionSuccess = () => {
		updateBalance(walletAccount as string, ethereum, protocol, dispatch)
	}

	const updateWithdrawProps = (props: IWithdrawProps) => {
		setWithdrawProps(props)

		localStorage.setItem(WITHDRAW_PROPS, JSON.stringify(props))
	}

	const updateInvoiceStatus = async () => {
		const tx =
			protocol === ProtocolEnumType.NEAR
				? await getTransactionResult(transactionHash as string)
				: null

		return getTransactionDetails(
			OperationEnumType.WITHDRAWAL,
			transactionHash as string,
			walletAccount as string,
			getWalletNameByProtocol(protocol, walletName),
			protocol,
			invoiceToken,
			totalAmount,
			tx ? tx.transaction_outcome.outcome.gas_burnt : withdrawProps.gasUsed,
			tx
				? // @ts-ignore
				  tx.transaction_outcome.outcome.tokens_burnt
				: withdrawProps.gasPrice,
			0,
			contract as ContractEnumType,
		)
	}

	const onCatchShowError = (error: any | undefined = undefined) => {
		setWithdrawDisabled(false)

		onCatchForWalletExtension(dispatch, error)

		localStorage.removeItem(PREVENT_UNLOAD)
	}

	const onSignTransfer = async () => {
		if (!crossChain.depositAddress || !crossChain.originToken) return

		const amountStr = toBaseUnits(totalAmount, crossChain.originToken.decimals)
		const { depositAddress } = crossChain

		// Show TransactionProgress immediately while the user signs and tx is in flight
		setModalView('cross_chain_submitted')

		const confirmTransfer = async (txHash: string) => {
			await submitNearIntentsDepositTxHash(depositAddress, txHash).catch(
				() => {},
			)
			setCrossChain((prev) => ({
				...prev,
				transferTxHash: txHash,
				step: 'transfer_submitted',
			}))
			setModalView('cross_chain_complete')
		}

		try {
			if (protocol === ProtocolEnumType.NEAR) {
				const transferCallbackUrl = buildCallbackUrl({
					cross_chain: '1',
					cross_chain_invoice: invoiceId,
					cross_chain_token: JSON.stringify(crossChain.selectedToken),
					cross_chain_origin: JSON.stringify(crossChain.originToken),
					cross_chain_recipient: crossChain.recipient,
					cross_chain_step: '2',
					withdrawal_hash: transactionHash ?? '',
					deposit_addr: depositAddress,
					cross_chain_amount_out: crossChain.amountOut ?? '',
				})
				const result: any = await ftTransferWithStorageDeposit(
					invoiceToken as string,
					depositAddress,
					amountStr,
					transferCallbackUrl,
				)
				let txHash: string | null = null
				if (
					result &&
					'response' in result &&
					Symbol.iterator in Object(result.response)
				) {
					const [response] =
						result.response as Array<providers.FinalExecutionOutcome>
					txHash = response.transaction.hash
				}
				if (txHash) {
					await confirmTransfer(txHash)
				}
			} else if (ERC20Protocols.includes(protocol)) {
				const provider = getWeb3Provider(protocol, ethereum)
				const signer = await provider.getSigner()
				const ERC20_ABI = [
					'function transfer(address to, uint256 amount) returns (bool)',
				]
				const tokenContract = new ethers.Contract(
					invoiceToken as string,
					ERC20_ABI,
					signer,
				)
				const transaction: ethers.ContractTransactionResponse =
					await tokenContract.transfer(depositAddress, BigInt(amountStr))
				await transaction.wait()
				await confirmTransfer(transaction.hash)
			} else if (protocol === ProtocolEnumType.TRON) {
				const { abi } = await window.tronWeb.trx.getContract(invoiceToken)
				const tronContract = await window.tronWeb.contract(
					abi.entrys,
					invoiceToken as string,
				)
				const txHash: string = await tronContract
					.transfer(depositAddress, amountStr)
					.send()
				await confirmTransfer(txHash)
			}
		} catch (error) {
			setModalView('cross_chain_transfer')
			setCrossChain((prev) => ({ ...prev, step: 'pending_transfer' }))
			onCatchForWalletExtension(dispatch, error)
		}
	}

	const tronWithdraw = async (props: IWithdrawProps) => {
		const tronContract = await window.tronWeb.contract(
			TronAbi,
			contract || (app_config.env.REACT_APP_TRON_CONTRACT as string),
		)

		return tronContract
			.withdraw(invoiceToken, parse(invoiceId))
			.send()
			.then(async (transaction: string) => {
				const payTx = await getTronTransactionInfo(transaction)

				setTransactionHash(transaction)

				updateWithdrawProps({
					...props,
					transactionHash: transaction,
					gasUsed: payTx.receipt.energy_usage_total,
					gasPrice: payTx.fee ?? 0,
				})
			})
	}

	useUpdateEffect(() => {
		if (invoiceId === withdrawState.invoiceId) {
			setWithdrawDisabled(true)

			if (!withdrawState.isLoadingWithdraw && withdrawState.isWithdrawReady) {
				localStorage.setItem(PREVENT_UNLOAD, 'true')

				const props: IWithdrawProps = {
					invoiceId: withdrawState.invoiceId as string,
					totalAmount: totalAmount.toString(),
				}

				updateWithdrawProps(props)

				if (protocol === ProtocolEnumType.NEAR) {
					if (walletName === walletList[0].walletName) {
						window.onbeforeunload = null
					}

					const withdrawCallbackUrl =
						isCrossChain && crossChain.selectedToken && crossChain.originToken
							? buildCallbackUrl({
									cross_chain: '1',
									cross_chain_invoice: invoiceId,
									cross_chain_token: JSON.stringify(crossChain.selectedToken),
									cross_chain_origin: JSON.stringify(crossChain.originToken),
									cross_chain_recipient: crossChain.recipient,
							  })
							: undefined

					ftWithdrawCall(
						contract || app_config.env.REACT_APP_NEAR_CONTRACT,
						withdrawState.invoiceId as string,
						invoiceToken as WalletAccountBalanceToken,
						withdrawCallbackUrl,
					)
						.then((returns) => {
							if (
								returns &&
								'response' in returns &&
								Symbol.iterator in Object(returns.response)
							) {
								const [response] =
									returns.response as Array<providers.FinalExecutionOutcome>
								const { hash } = response.transaction

								setTransactionHash(hash)

								updateWithdrawProps({
									...props,
									transactionHash: hash,
								})
								return
							}

							onCatchShowError()
						})
						.catch(onCatchShowError)
				} else if (ERC20Protocols.includes(protocol)) {
					const gasLimit = 150000
					const provider = getWeb3Provider(protocol, ethereum)
					provider.getSigner().then((signer) => {
					const ethContract = new ethers.Contract(
						contract || getMetaMaskContractByProtocol(protocol),
						Abi,
						signer,
					)

					ethContract
						.withdraw(invoiceToken, Array.from(parse(invoiceId)), {
							gasLimit,
						})
						.then((transaction: ethers.ContractTransactionResponse) => {
							transaction
								?.wait()
								.then(async (tx) => {
									let gasPrice = 0

									if (
										!tx?.gasPrice &&
										protocol === ProtocolEnumType.BSC &&
										window.ethereum
									) {
										const currentGasPrice = await window.ethereum.request({
											method: 'eth_gasPrice',
										})

										gasPrice = parseInt(currentGasPrice ?? '', 16)
									}

									setTransactionHash(transaction.hash)

									updateWithdrawProps({
										...props,
										transactionHash: transaction.hash,
										gasUsed: Number(tx?.gasUsed ?? 0),
										gasPrice:
											Number(tx?.gasUsed ?? 0) *
											(tx?.gasPrice != null ? Number(tx.gasPrice) : gasPrice),
									})
								})
								.catch(onCatchShowError)
						})
						.catch(onCatchShowError)
					}).catch(onCatchShowError)
				} else if (protocol === ProtocolEnumType.TRON) {
					tronWithdraw(props).catch(onCatchShowError)
				}
			}
		}
	}, [
		withdrawState.isWithdrawReady,
		withdrawState.isLoadingWithdraw,
		withdrawState.invoiceId,
	])

	useEffect(() => {
		if (
			withdrawProps &&
			withdrawProps.invoiceId === invoiceId &&
			invoiceStatus !== 'closed' &&
			transactionHash &&
			walletAccount
		) {
			updateInvoiceStatus().then((transactionDetails) => {
				dispatch(
					updateInvoiceStatusRequest({
						status: 'closed',
						invoiceId: withdrawProps.invoiceId as string,
						transactionDetails,
					}),
				)
			})
		}
	}, [withdrawProps, walletAccount, transactionHash])

	useUpdateEffect(() => {
		if (isUpdateInvoiceStatusComplete) {
			localStorage.removeItem(PREVENT_UNLOAD)
		}
	}, [isUpdateInvoiceStatusComplete])

	// After the original withdrawal tx is confirmed, fetch a real (non-dry) quote
	// to get a depositAddress and launch the cross-chain transfer step
	useEffect(() => {
		if (
			!isCrossChain ||
			!transactionHash ||
			!crossChain.selectedToken ||
			!crossChain.recipient ||
			!crossChain.originToken ||
			crossChain.step !== 'idle'
		)
			return

		requestNearIntentsUserSwapQuote({
			dry: false,
			originAsset: crossChain.originToken.assetId,
			destinationAsset: crossChain.selectedToken.assetId,
			amount: toBaseUnits(totalAmount, crossChain.originToken.decimals),
			refundTo: walletAccount as string,
			recipient: crossChain.recipient,
		})
			.then((response) => {
				setModalView('cross_chain_transfer')
				setCrossChain((prev) => ({
					...prev,
					depositAddress: response.quote.depositAddress ?? null,
					amountOut: response.quote.amountOutFormatted,
					amountOutUsd: response.quote.amountOutUsd,
					step: 'pending_transfer',
				}))
			})
			.catch((error: Error) => {
				dispatch(
					onOpenNotification({
						message: error.message,
						notificationType: 'error',
					}),
				)
			})
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [transactionHash, isCrossChain])

	// NEAR wallet rejection: errorCode is set in URL — clear stale state and show error.
	useEffectOnce(() => {
		function handleNearWalletRejection() {
			if (!urlError) return
			localStorage.removeItem(WITHDRAW_PROPS)
			dispatch(resetWithdraw())
			const raw = searchParams.get('errorMessage')
			const message = raw ? decodeURIComponent(raw) : 'Transaction was rejected'
			dispatch(onOpenNotification({ message, notificationType: 'error' }))
			clearNearRedirectParams()
		}
		// HACK: this makes sure this check is run after setSearchParams in `invoices-view`
		// Without this, changes to query params will be overwritten by `invoices-view`'s useEffect
		setTimeout(handleNearWalletRejection, 0)
	})

	// After redirect 2: browser returned from NEAR wallet after ft_transfer signing.
	// URL has the transfer tx hash; restore complete view.
	useEffectOnce(() => {
		if (!isStep2Return) return
		const transferHash = urlHash!
		const depositAddr = searchParams.get('deposit_addr')!
		submitNearIntentsDepositTxHash(depositAddr, transferHash)
			.catch(() => {})
			.finally(() => {
				setCrossChain((prev) => ({
					...prev,
					transferTxHash: transferHash,
					step: 'transfer_submitted',
				}))
				setModalView('cross_chain_complete')
			})
	})

	return (
		<>
			{invoiceStatus === 'paid' && (
				<Button
					type="button"
					buttonStyle={buttonStyle}
					variant={variant}
					onClick={onWithdraw}
				>
					Withdraw
				</Button>
			)}
			{!!walletAccount && (
				<Modal
					className={`without-background${
						isCrossChain ? ' withdraw-modal--wide' : ''
					}`}
					isOpen={
						isModalOpen ||
						modalView === 'cross_chain_transfer' ||
						modalView === 'cross_chain_complete'
					}
					onClose={() => {
						if (modalView !== 'cross_chain_transfer') {
							setIsModalOpen(false)
						}
						// block close while user must sign
					}}
					component={
						<div className="withdraw__selective-list">
							{modalView === 'withdraw' && (
								<>
									<Section className="selective-list__item">
										<img
											src={getWalletIconByProtocol(protocol, walletIcon)}
											alt="Wallet icon"
											className="wallet-balance__wallet-img large m-b-half"
										/>
										<h2 className="h2">
											&nbsp;
											{getWalletNameByProtocol(protocol, walletName)}
										</h2>
										<p className="text-medium m-b-half">
											{getFormattedAccount(walletAccount)}
										</p>
										<div className="cross-chain-checkbox">
											<label htmlFor="cross-chain-toggle">
												<input
													id="cross-chain-toggle"
													type="checkbox"
													checked={isCrossChain}
													onChange={(e) => {
														setIsCrossChain(e.target.checked)
														if (!e.target.checked) {
															setCrossChain((prev) => ({
																...prev,
																selectedToken: null,
																recipient: '',
																originToken: null,
															}))
														}
													}}
												/>
												&nbsp;Withdraw in another currency
											</label>
										</div>
										{isCrossChain && !isStep1Return && (
											<CrossChainSelector
												invoiceToken={invoiceToken}
												totalAmount={totalAmount}
												walletAccount={walletAccount as string}
												protocol={protocol}
												onSelectionChange={({
													token,
													recipient: r,
													originToken,
												}: CrossChainSelection) => {
													setCrossChain((prev) => ({
														...prev,
														selectedToken: token,
														recipient: r,
														originToken,
													}))
												}}
											/>
										)}
										<Button
											type="button"
											buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
											variant={CONTAINED}
											onClick={doWithdraw}
											disabled={
												isWithdrawDisabled ||
												(isCrossChain &&
													(!crossChain.selectedToken ||
														!crossChain.recipient ||
														!crossChain.originToken))
											}
										>
											Withdraw
										</Button>
									</Section>
									{((localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ??
										user.protocol) === ProtocolEnumType.NEAR && (
										<Section className="selective-list__item wrong-wallet">
											<h2 className="h2 text-center m-b-half">Wrong wallet?</h2>
											<Button
												type="button"
												buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
												variant={CONTAINED}
												onClick={changeWallet}
											>
												Disconnect
											</Button>
										</Section>
									)}
									{isWithdrawDisabled ? (
										<TransactionProgress
											transactionTitles={TRANSACTION_TITLES_TO}
											transactionDetails={{
												amount: `${totalAmount} ${tokenSymbols[invoiceToken]}`,
												to: (
													<TextCopy
														text={walletAccount}
														className="bold copy-button-left text-medium"
													/>
												),
												dateTime: new Date().toLocaleString(),
												confirmations: 'pending',
											}}
											onCloseCallback={() => {}}
										/>
									) : null}
								</>
							)}

							{modalView === 'cross_chain_transfer' && (
								<CrossChainTransferStep
									invoiceToken={invoiceToken}
									totalAmount={totalAmount}
									protocol={protocol}
									selectedToken={crossChain.selectedToken}
									amountOut={crossChain.amountOut}
									amountOutUsd={crossChain.amountOutUsd}
									depositAddress={crossChain.depositAddress}
									recipient={crossChain.recipient}
									transactionHash={transactionHash}
									onSignTransfer={onSignTransfer}
								/>
							)}
							{modalView === 'cross_chain_complete' && (
								<CrossChainComplete
									invoiceToken={invoiceToken}
									totalAmount={totalAmount}
									selectedToken={crossChain.selectedToken}
									amountOut={crossChain.amountOut}
									amountOutUsd={crossChain.amountOutUsd}
									depositAddress={crossChain.depositAddress}
									recipient={crossChain.recipient}
									transferTxHash={crossChain.transferTxHash}
									protocol={protocol}
									onDone={onTransactionSuccessClose}
								/>
							)}
						</div>
					}
				/>
			)}
			{modalView === 'cross_chain_submitted' && (
				<CrossChainSubmitted
					invoiceToken={invoiceToken}
					totalAmount={totalAmount}
					selectedToken={crossChain.selectedToken}
					amountOut={crossChain.amountOut}
					recipient={crossChain.recipient}
					onClose={onTransactionSuccessClose}
				/>
			)}
			{withdrawProps &&
			withdrawProps.invoiceId === invoiceId &&
			invoiceStatus === 'closed' &&
			transactionHash &&
			walletAccount &&
			!isCrossChain ? (
				<TransactionSuccess
					protocol={protocol}
					transactionHash={transactionHash}
					transactionTitles={TRANSACTION_TITLES_TO}
					transactionDetails={{
						amount: `${totalAmount} ${tokenSymbols[invoiceToken]}`,
						to: (
							<TextCopy
								text={walletAccount}
								className="bold copy-button-left text-medium"
							/>
						),
						dateTime: new Date().toLocaleString(),
						confirmations: 'complete',
					}}
					onCloseCallback={onTransactionSuccessClose}
					onSuccessCallback={onTransactionSuccess}
				/>
			) : null}
		</>
	)
}

export default Withdraw
