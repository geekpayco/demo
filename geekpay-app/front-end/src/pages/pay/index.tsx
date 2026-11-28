import { ArrowBack } from '@mui/icons-material'
import {
	Dialog,
	DialogActions,
	DialogContent,
	FormControl,
	IconButton,
	InputLabel,
	MenuItem,
} from '@mui/material'
import ArticleHeader from 'components/ArticleHeader'

import app_config from 'config/app_config'
import {
	CHECKOUT_PAGE_INVOICE_IDS,
	PAY_DATA,
	PREVENT_UNLOAD,
} from 'constants/localStorageKeys'
import { TRANSACTION_TITLES_FROM } from 'constants/transactionTitles'

import { useWalletSelector } from 'context/WalletSelectorContext'
import { ethers } from 'ethers'
import { useMetaMask } from 'metamask-react'

import paths from 'navigation/paths'
import { providers } from 'near-api-js'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Navigate, useNavigate } from 'react-router'

import { useSearchParams } from 'react-router-dom'
import { useEffectOnce, useUpdateEffect } from 'react-use'

import {
	updateInvoicesAccountRequest,
	updateInvoicesAccountReset,
	updateInvoicesReadyToPayRequest,
	updateInvoicesReadyToPayReset,
} from 'redux/invoice/reducer'
import {
	ContractEnumType,
	IUpdateInvoiceTransactionDetails,
	OperationEnumType,
	ProtocolEnumType,
} from 'redux/invoice/types'
import { onOpenNotification } from 'redux/notification/reducer'
import {
	proceedToPaymentRequest,
	proceedToPaymentSuccess,
	setIsRequestSuccessStatus,
} from 'redux/pay/reducer'
import { selectPay } from 'redux/pay/selectors'
import {
	getUserWalletsRequest,
} from 'redux/user/reducer'
import { selectUser } from 'redux/user/selectors'

import { selectWalletAccount } from 'redux/walletAccount/selectors'
import {
	TokenSymbols,
	WalletAccountBalanceToken,
} from 'redux/walletAccount/types'

import {
	Article,
	Button,
	ExtraSmallParagraph,
	H2,
	Input,
	Select,
	SemiBoldParagraph,
	TextCopy,
	TransactionProgress,
	TransactionSuccess,
} from 'share'

import { getExponentByToken, parseAmount } from 'utils/amountParser'

import EthAbi from 'utils/eth/abi'
import {
	getCustomerRecipientTitle,
	getInvoiceToken,
	getProtocolByToken,
	tokenCoinPrices,
	tokenSymbols,
} from 'utils/invoiceUtils'

import {
	ftTransferCall, ftTransferCallDirect,
	getTransactionResult,
	getWalletInfo,
	nearTransferCall, nearTransferCallDirect,
} from 'utils/nearUtils'
import { getTransactionDetails } from 'utils/transactions'
import TronAbi, { tronTokenAbi, tronTransferAbi } from 'utils/tron/abi'
import {
	connectWalletByProtocol,
	ERC20Protocols,
	getMetaMaskContractByProtocol,
	getTronTransactionInfo,
	getUserProtocol,
	getWalletNameByProtocol,
	getWeb3Provider,
	isFiatCurrencyToken,
	isNativeWalletAccountBalanceEmpty, ITronTransaction,
	ITronTransactionInfo, onCatchForWalletExtension,
	updateBalance,
	walletList,
} from 'utils/wallets'
import { parse } from 'uuid'
import buttonSettings from 'constants/buttonSettings'
import {
	getFormattedAccount,
	hasCurrentSubscriptionItem,
	sendGtagEvent,
	SubscriptionItemEnumType,
} from 'utils/userUtils'
import { selectCoinPrices } from 'redux/coinPrices/selectors'
import { getCoinPricesRequest } from 'redux/coinPrices/reducer'
import { selectInvoice } from 'redux/invoice/selectors'
import { RoleEnumType } from 'redux/user/types'
import { SelectChangeEvent } from '@mui/material/Select/SelectInput'
import Wallet from './components/Wallet'

import './index.scss'

export interface IPayProps {
	receiver_id: string
	receiver_account_id: string
	amount: string
	token: WalletAccountBalanceToken
	idInvoice: string
	created_on_blockchain: boolean
}

export interface IPayPropsStorage {
	payProps: IPayProps[]
	contractAddress: ContractEnumType
	contractFeePercent: number
	token: WalletAccountBalanceToken
}

const { PRIMARY, SECONDARY, MEDIUM_W, MEDIUM_H, TEXT, CONTAINED, MARGIN_LEFT } =
	buttonSettings

const getInvoiceIdsFromPayProps = (payProps: IPayProps[]) =>
	JSON.stringify(payProps.map(({ idInvoice }) => idInvoice))

const Pay = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const { modal, selector } = useWalletSelector()
	const { status, connect, ethereum } = useMetaMask()

	const payPropsLocalStorageData = localStorage.getItem(PAY_DATA)

	if (!payPropsLocalStorageData) return <Navigate to={paths.invoices} />

	const payPropsStorage = JSON.parse(
		payPropsLocalStorageData as string
	) as IPayPropsStorage
	const { token, contractAddress, contractFeePercent } = payPropsStorage
	const protocol = getProtocolByToken(token)
	const isERC20 = ERC20Protocols.includes(protocol)

	const [searchParams] = useSearchParams()
	const [payProps, setPayProps] = useState(
		payPropsStorage.payProps
	)
	const [transactionHash, setTransactionHash] = useState(
		searchParams.get('transactionHashes')
	)
	const [isPaymentLoading, setIsPaymentLoading] = useState(false)
	const [transactions, setTransactions] = useState<
		IUpdateInvoiceTransactionDetails[]
	>([])
	const [isTokenConfirmationOpen, setIsTokenConfirmationOpen] = useState(false)
	const [isSameReceiverWarningOpen, setIsSameReceiverWarningOpen] = useState(false)
	const [isTokenConfirmationAccepted, setIsTokenConfirmationAccepted] =
		useState<boolean | undefined>(undefined)
	const [receivingWallet, setReceivingWallet] = useState('')
	const [comment, setComment] = useState('')

	const { walletAccount, walletBalances } = useSelector(selectWalletAccount)
	const { user, userWallets } = useSelector(selectUser)
	const { isProceedPaymentLoading, isRequestSuccess } = useSelector(selectPay)
	const { userWalletAcceptedTokens, isWalletAcceptedTokensLoading } =
		useSelector(selectUser)
	const { coinPrices, isCoinPricesLoading } = useSelector(selectCoinPrices)
	const {
		isUpdateInvoicesReadyToPayLoading,
		isUpdateInvoicesReadyToPaySuccess,
		isUpdateInvoicesAccountLoading,
		isUpdateInvoicesAccountSuccess,
	} = useSelector(selectInvoice)

	const isSmartContractPayment = hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.SMART_CONTRACT);

	const totalAmount = payProps.reduce(
		(total, nextInvoice) => total + parseFloat(nextInvoice.amount),
		0
	)
	const totalAmountConverted = parseFloat(
		(totalAmount / coinPrices[tokenCoinPrices[token]].usd).toFixed(5)
	)

	const feeMultiplier = contractFeePercent / 100
	const totalCommission = isSmartContractPayment
		? parseFloat(
			(parseFloat(totalAmount.toFixed(2)) * feeMultiplier).toFixed(5),
		)
		: 0
	const totalCommissionConverted = isSmartContractPayment
		? parseFloat(
			(totalAmountConverted * feeMultiplier).toFixed(8),
		) : 0

	const payAmount = parseFloat(
		(totalAmount + totalCommission).toFixed(5)
	)

	const convertedAmount = isFiatCurrencyToken(token)
		? parseFloat(
			(totalAmountConverted + totalCommissionConverted).toFixed(8)
		)
		: parseFloat(
			(coinPrices[tokenCoinPrices[token]].usd * payAmount).toFixed(2)
		)

	const currentToken = getInvoiceToken(token)
	const currentPayAmount = parseFloat(
		isFiatCurrencyToken(token)
			? convertedAmount.toFixed(8)
			: payAmount.toFixed(5)
	)

	const receiverTitle = getCustomerRecipientTitle(user, user.team, RoleEnumType.CONTRACTOR)

	const onGoBack = () => {
		const invoiceIds = getInvoiceIdsFromPayProps(payProps)

		localStorage.setItem(CHECKOUT_PAGE_INVOICE_IDS, invoiceIds)

		navigate(paths.checkout)
	}

	const onTransactionSuccess = async () => {
		let transactionDetails = []

		if (protocol === ProtocolEnumType.NEAR) {
			const { walletName } = getWalletInfo(selector)

			if (!transactionHash) {
				throw new Error('Missing hash for Near transaction')
			}

			let nearTransactionHashes = transactionHash.split(',')
				.map((nearTransactionHash, i) => ({ nearTransactionHash, i }))

			if (!isSmartContractPayment && nearTransactionHashes.length === 1 && payProps.length > 1) {
				// filling for batch direct payment in tokens (not Near native)
				nearTransactionHashes = payProps.map((ignored, i) => ({ ...nearTransactionHashes[0], i }))
			}

			for (const { i, nearTransactionHash } of nearTransactionHashes) {
				const tx = await getTransactionResult(nearTransactionHash)

				transactionDetails.push(
					getTransactionDetails(
						OperationEnumType.PAYMENT,
						nearTransactionHash,
						walletAccount as string,
						walletName,
						protocol,
						currentToken,
						isSmartContractPayment
							? currentPayAmount
							: parseFloat(payProps[i].amount),
						tx.transaction_outcome.outcome.gas_burnt,
						// @ts-ignore
						tx.transaction_outcome.outcome.tokens_burnt,
						totalCommission
					)
				)
			}
		} else {
			transactionDetails = [...transactions]
		}

		dispatch(
			updateInvoicesReadyToPayRequest({
				invoiceIds: payProps.map(({ idInvoice }) => idInvoice),
				tokenPrice: coinPrices[tokenCoinPrices[token]].usd,
				transactionDetails,
			})
		)

		updateBalance(
			walletAccount as string,
			ethereum,
			protocol,
			dispatch
		)
	}

	const onClose = () => {
		localStorage.removeItem(PAY_DATA)

		dispatch(
			updateInvoicesReadyToPayReset()
		)

		navigate(paths.invoices)
	}

	const onTokenConfirmation = (isAccepted = false) => {
		setIsTokenConfirmationOpen(false)
		setIsTokenConfirmationAccepted(isAccepted)
	}

	const onTokenConfirmationClose = () => {
		setIsTokenConfirmationOpen(false)
	}

	const onSameReceiverWarningClose = () => {
		setIsSameReceiverWarningOpen(false)
	}

	const onSameReceiverWarningContinue = () => {
		const invoiceIds = payProps.filter(
			(payProp) => payProp.receiver_id === user.id
		).map((payProp) => payProp.idInvoice)

		dispatch(
			updateInvoicesAccountRequest({
				invoiceIds,
				accountId: receivingWallet,
			})
		)
	}

	const onChangeReceivingWallet = (
		event: SelectChangeEvent
	) => {
		setReceivingWallet(event.target.value)
	}

	const notifyOnCatch = (
		error: any | undefined = undefined,
		notificationType: 'error' | 'success' | 'warning' | 'info' | null = 'warning'
	) => {
		setIsPaymentLoading(false)

		onCatchForWalletExtension(dispatch, error, notificationType)

		localStorage.removeItem(PREVENT_UNLOAD)
	}

	const getTransactionInfo = async (
		transaction: ethers.ContractTransactionResponse | ITronTransaction,
		tokenTx:
			| ethers.ContractTransactionReceipt
			| ITronTransactionInfo
			| undefined = undefined,
	): Promise<[number, number, string]> => {
		let gasUsed
		let gasPrice = 0
		let tHash = ''

		if ('send' in transaction) {
			// TRC
			// @ts-ignore
			try {
				tHash = await transaction?.send({
					feeLimit: 10000000000
				})
			} catch (e) {
				notifyOnCatch(e)
			}

			const payTx = await getTronTransactionInfo(tHash)

			gasPrice = tokenTx
				? ((tokenTx as ITronTransactionInfo).fee ?? 0) + (payTx.fee ?? 0)
				: (payTx.fee ?? 0)
			gasUsed = tokenTx
				? (tokenTx as ITronTransactionInfo).receipt.energy_usage_total +
				payTx.receipt.energy_usage_total
				: payTx.receipt.energy_usage_total
		} else {
			// ERC
			// @ts-ignore
			const payTx = await transaction?.wait()

			tHash = payTx?.hash ?? ''

			gasUsed = tokenTx
				? Number((tokenTx as ethers.ContractTransactionReceipt).gasUsed + (payTx?.gasUsed ?? 0n))
				: Number(payTx?.gasUsed ?? 0n)

			if (payTx?.gasPrice) {
				gasPrice = tokenTx
					? Math.round(
						Number(
							((tokenTx as ethers.ContractTransactionReceipt).gasPrice + payTx.gasPrice) / 2n
						)
					)
					: Number(payTx.gasPrice)
			} else if (protocol === ProtocolEnumType.BSC && window.ethereum) {
				const currentGasPrice = await window.ethereum.request({ method: 'eth_gasPrice' })

				gasPrice = parseInt(currentGasPrice ?? '', 16)
			}
		}


		return [gasUsed, gasPrice, tHash]
	}

	const makeMetaMaskOrTronLinkPayment = async () => {
		let contract: any
		let tokenContract: any

		setTransactions([])

		if (ERC20Protocols.includes(protocol)) {
			const provider = getWeb3Provider(protocol, ethereum)
			const signer = await provider.getSigner()
			contract = new ethers.Contract(
				contractAddress ?? getMetaMaskContractByProtocol(protocol),
				EthAbi,
				signer
			)
			tokenContract = new ethers.Contract(
				token,
				[
					'function approve(address _spender, uint256 _value)',
					'function allowance(address owner, address spender) external view returns (uint256)'
				],
				signer
			)
		} else {
			contract = await window.tronWeb.contract(
				TronAbi,
				contractAddress ?? app_config.env.REACT_APP_TRON_CONTRACT as string
			)
			tokenContract = await window.tronWeb.contract(tronTokenAbi, token)
		}

		const processContract = (
			tokenTx:
				| ethers.ContractTransactionReceipt
				| ITronTransactionInfo
				| undefined = undefined
		) => {
			const gasLimit = 250000 * payProps.length
			const payInvoices = payProps.map(
					({ idInvoice, amount, receiver_account_id }) =>
						protocol === ProtocolEnumType.TRON
							? [
								parse(idInvoice),
								receiver_account_id,
								parseAmount(amount, token),
							]
							: {
								invoiceId: Array.from(parse(idInvoice)),
								receiver: receiver_account_id,
								amount: BigInt(parseAmount(amount, token)),
							}
				)

			;(protocol === ProtocolEnumType.TRON
					? new Promise((resolve) => {
						resolve(contract.deposit(payInvoices, token))
					})
					: contract.deposit(payInvoices, token, { gasLimit })
			)
				.then(async (transaction: ethers.ContractTransactionResponse | ITronTransaction) => {
					const [gasUsed, gasPrice, trsHash] = await getTransactionInfo(transaction, tokenTx)

					setTransactions(() => [
						getTransactionDetails(
							OperationEnumType.PAYMENT,
							trsHash,
							walletAccount as string,
							getWalletNameByProtocol(protocol),
							protocol,
							token,
							payAmount,
							gasUsed,
							protocol === ProtocolEnumType.TRON
								? gasPrice
								: gasPrice * gasUsed,
							totalCommission,
							contractAddress,
						),
					])
				})
				.catch(notifyOnCatch)
		}

		const processWithTokenApprove = () => {
			const approveAmount = ethers.MaxUint256

			;(protocol === ProtocolEnumType.TRON
					? tokenContract
						.approve(
							contractAddress ?? app_config.env.REACT_APP_TRON_CONTRACT as string,
							approveAmount.toString()
						)
						.send()
					: tokenContract
						.approve(
							contractAddress ?? getMetaMaskContractByProtocol(protocol),
							approveAmount,
							{ gasLimit: 80000 }
						)
			)
				.then(async (tokenTransaction: ethers.ContractTransactionResponse | string) => {
					const tokenTx =
						typeof tokenTransaction === 'string'
							? await getTronTransactionInfo(tokenTransaction)
							: (await tokenTransaction?.wait()) ?? undefined

					processContract(tokenTx)
				})
				.catch(notifyOnCatch)
		}

		const processWithResetTokenApprove = () => {
			const approveAmount = 0n

			;(protocol === ProtocolEnumType.TRON
					? tokenContract
						.approve(
							contractAddress ?? app_config.env.REACT_APP_TRON_CONTRACT as string,
							approveAmount.toString()
						)
						.send()
					: tokenContract.approve(
						contractAddress ?? getMetaMaskContractByProtocol(protocol),
						approveAmount,
						{ gasLimit: 70000 }
					)
			)
				.then(async (tokenTransaction: ethers.ContractTransactionResponse | string) => {
					// eslint-disable-next-line @typescript-eslint/no-unused-expressions
					;(typeof tokenTransaction === 'string'
						? await getTronTransactionInfo(tokenTransaction)
						: await tokenTransaction?.wait())

					processWithTokenApprove()
				})
				.catch(notifyOnCatch)
		}

		let allowance = await (
			protocol === ProtocolEnumType.TRON
				? tokenContract.allowance(
					walletAccount,
					contractAddress ?? app_config.env.REACT_APP_TRON_CONTRACT as string,
				).call()
				: tokenContract.allowance(
					walletAccount,
					contractAddress ?? getMetaMaskContractByProtocol(protocol),
				)
		)
		if (protocol === ProtocolEnumType.TRON) {
			allowance = BigInt(allowance.toString());
		}

		const exp = getExponentByToken(token)
		const toSpend = BigInt(parseAmount(payAmount.toFixed(exp >= 5 ? 5 : exp), token))

		if (allowance >= toSpend) {
			processContract()
		} else if (allowance === 0n) {
			dispatch(
				onOpenNotification({
					message: `In order to proceed with transaction in ${payAmount} ${tokenSymbols[token]} you have to approve it first.`,
					notificationType: 'info',
				})
			)

			processWithTokenApprove()
		} else {
			dispatch(
				onOpenNotification({
					message: `In order to proceed with transaction in ${payAmount} ${tokenSymbols[token]} you have to re-approve it first.`,
					notificationType: 'info',
				})
			)

			processWithResetTokenApprove()
		}
	}

	const makeMetaMaskOrTronLinkDirectPayment = async () => {
		let contract: any

		setTransactions([])

		if (ERC20Protocols.includes(protocol)) {
			// ERC-20
			const provider = getWeb3Provider(protocol, ethereum)
			const signer = await provider.getSigner()

			contract = new ethers.Contract(
				token,
				payProps.map(() => 'function transfer(address to, uint256 amount)'),
				signer
			)
		} else {
			// Tron
			contract = await window.tronWeb.contract(tronTransferAbi, token)
		}

		const contractTransfers = []
		// eslint-disable-next-line no-restricted-syntax
		for (const payPropsItem of payProps) {
			contractTransfers.push(
				contract.transfer(payPropsItem.receiver_account_id, BigInt(parseAmount(payPropsItem.amount, token)))
			)
		}

		;(Promise.allSettled(
			contractTransfers.map(cTransfer => new Promise<ethers.ContractTransactionResponse>((resolve) => {
				try {
					resolve(cTransfer)
				} catch (e) {
					notifyOnCatch(e, 'info')
				}
			}))
		).then(async (ercTrcTransactionsSettle: any[]) => {
			const pendingTransactions: IUpdateInvoiceTransactionDetails[] = []

			if (ercTrcTransactionsSettle.some(some => some.status !== 'fulfilled')) {
				throw new Error(
					`You have rejected one of the transactions inside the bulk, check the payments to be executed in bulk and try again\n
					Contact support@geekpay.co anytime if you have any questions`
				)
			}

			const transactionSettleResult = ercTrcTransactionsSettle.map((map, key) => ({
					transaction: (map as PromiseFulfilledResult<any>).value,
					key
				})
			)
			for (const { key, transaction } of transactionSettleResult) {
				const [gasUsed, gasPrice, trsHash] = await getTransactionInfo(transaction)

				pendingTransactions.push(
					getTransactionDetails(
						OperationEnumType.PAYMENT,
						trsHash,
						walletAccount as string,
						getWalletNameByProtocol(protocol),
						protocol,
						token,
						parseFloat(payProps[key].amount),
						gasUsed,
						protocol === ProtocolEnumType.TRON
							? gasPrice
							: gasPrice * gasUsed,
						totalCommission,
						contractAddress,
					),
				)
			}

			setTransactions(() => [
				...pendingTransactions
			])
		})
			.catch(notifyOnCatch)
			.finally(() => {
				setIsPaymentLoading(false)
			}))
	}

	const doPayment = () => {
		sendGtagEvent('payment_transaction_start')

		setIsPaymentLoading(true)

		localStorage.setItem(PREVENT_UNLOAD, 'true')

		if (protocol === ProtocolEnumType.NEAR) {
			const { walletName } = getWalletInfo(selector)

			if (walletName === walletList[0].walletName) {
				window.onbeforeunload = null
			}

			const isDirectNearTransfer = [
				WalletAccountBalanceToken.NEAR,
				WalletAccountBalanceToken.USD_NEAR,
			].includes(token)

			let nearPromise;

			if (isDirectNearTransfer) {
				if (isSmartContractPayment) {
					// Escrow
					nearPromise = nearTransferCall(
						app_config.env.REACT_APP_NEAR_CONTRACT,
						parseAmount(currentPayAmount.toString(), token),
						payProps.map(({ idInvoice }) => idInvoice).join('#')
					)
				} else {
					// Direct
					nearPromise = nearTransferCallDirect(
						payProps.map(payItem => ({
							receiverId: payItem.receiver_account_id,
							deposit: parseAmount(payItem.amount.toString(), token),
						}))
					)
				}
			} else if (isSmartContractPayment) {
				// Escrow
				nearPromise = ftTransferCall(
					token,
					app_config.env.REACT_APP_NEAR_CONTRACT,
					parseAmount(payAmount.toFixed(5), token),
					payProps.map(({ idInvoice }) => idInvoice).join('#')
				)
			} else {
				// Direct
				nearPromise = ftTransferCallDirect(
					token,
					isSmartContractPayment,
					payProps.map(payItem => ({
						receiver_id: payItem.receiver_account_id,
						amount: parseAmount(parseFloat(payItem.amount).toFixed(5), token),
						msg: comment,
					}))
				)
			}

			nearPromise.then((returns) => {
				if (
					returns &&
					'response' in returns &&
					Symbol.iterator in Object(returns.response)
				) {
					const [response] =
						returns.response as Array<providers.FinalExecutionOutcome>

					setTransactionHash(response.transaction.hash)
					return;
				}

				notifyOnCatch()
			})
				.catch(notifyOnCatch)
		} else {
			(isSmartContractPayment
					? makeMetaMaskOrTronLinkPayment
					: makeMetaMaskOrTronLinkDirectPayment
			)()
				.catch(notifyOnCatch)
		}
	}

	const onPay = async () => {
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
			if (isNativeWalletAccountBalanceEmpty(
				protocol,
				walletAccount,
				walletBalances,
				ethereum,
				dispatch,
			)) return

			if (!walletBalances
				|| !walletBalances[currentToken]
				|| parseFloat(walletBalances[currentToken] ?? '0') < currentPayAmount
			) {
				dispatch(
					onOpenNotification({
						message: `Please make sure you have at least ${currentPayAmount} ${tokenSymbols[currentToken]} in your wallet balance`,
						notificationType: 'info',
					})
				)

				updateBalance(
					walletAccount as string,
					ethereum,
					protocol,
					dispatch
				)

				return
			}

			if (!isUpdateInvoicesAccountSuccess) {
				const receiverPayProps = payProps.find(
					(payProp) => payProp.receiver_id === user.id
				)
				if (receiverPayProps) {
					setReceivingWallet(receiverPayProps.receiver_account_id)
					setIsSameReceiverWarningOpen(true)

					return
				}
			}

			if (
				protocol !== ProtocolEnumType.NEAR &&
				isSmartContractPayment &&
				!isTokenConfirmationAccepted &&
				!userWalletAcceptedTokens.includes(token)
			) {
				setIsTokenConfirmationOpen(true)

				return
			}

			if (isRequestSuccess) {
				doPayment()
			} else {
				const isCreatedOnBlockchain = payProps.every(
					(invoice) =>
						protocol !== ProtocolEnumType.NEAR || invoice.created_on_blockchain
				)

				dispatch(
					isCreatedOnBlockchain
						? proceedToPaymentSuccess()
						: proceedToPaymentRequest({
							invoiceIds: payProps
								.filter((invoice) => !invoice.created_on_blockchain)
								.map((invoice) => invoice.idInvoice) as string[],
							tokenPrice: coinPrices[tokenCoinPrices[token]].usd
						})
				)
			}
		}
	}

	useEffect(() => {
		if (isRequestSuccess) {
			doPayment()
		}
	}, [isRequestSuccess])

	useUpdateEffect(() => {
		if (transactions.length) {
			setIsPaymentLoading(false)
		}
	}, [transactions])

	useUpdateEffect(() => {
		if (isTokenConfirmationAccepted) {
			onPay().catch()
		}
	}, [isTokenConfirmationAccepted])

	useUpdateEffect(() => {
		if (isUpdateInvoicesAccountSuccess) {
			setPayProps(
				payProps.map((payProp) => {
					if (payProp.receiver_id === user.id) {
						return { ...payProp, receiver_account_id: receivingWallet }
					}

					return payProp
				})
			)
		}
	}, [isUpdateInvoicesAccountSuccess])

	useUpdateEffect(() => {
		if (isUpdateInvoicesAccountSuccess) {
			onSameReceiverWarningClose()

			onPay().catch()
		}
	}, [payProps])

	useEffect(() => {
		if (walletAccount && (transactionHash || (!isPaymentLoading && transactions.length))) {
			onTransactionSuccess()
				.catch(notifyOnCatch)
		}
	}, [walletAccount, transactionHash, isPaymentLoading, transactions])

	useUpdateEffect(() => {
		if (isUpdateInvoicesReadyToPaySuccess) {
			localStorage.removeItem(PREVENT_UNLOAD)
		}
	}, [isUpdateInvoicesReadyToPaySuccess])

	useUpdateEffect(() => {
		if (isSameReceiverWarningOpen) {
			dispatch(
				getUserWalletsRequest()
			)
		}
	}, [isSameReceiverWarningOpen])

	useEffectOnce(() => {
		dispatch(
			getCoinPricesRequest()
		)

		return () => {
			dispatch(
				setIsRequestSuccessStatus()
			)
			dispatch(
				updateInvoicesReadyToPayReset()
			)
			dispatch(
				updateInvoicesAccountReset()
			)

			localStorage.removeItem(PAY_DATA)
			localStorage.removeItem(PREVENT_UNLOAD)
		}
	})

	useEffect(() => {
		if (isUpdateInvoicesReadyToPaySuccess) {
			sendGtagEvent('payment_transaction_complete')
		}
	}, [isUpdateInvoicesReadyToPaySuccess])

	return (
		<Article className="pay">
			<ArticleHeader>
				<IconButton
					onClick={onGoBack}
					classes={{ root: 'article__header__back' }}
				>
					<ArrowBack className="article__header__back-arrow" />
				</IconButton>
				Payment
			</ArticleHeader>
			<div className="pay__wrapper">
				<section className="pay__payment-summary">
					<h3 className="pay-h3">Payment Summary</h3>
					<section className="pay-score">
						<div>
							<SemiBoldParagraph>
								{parseFloat(totalAmount.toFixed(5))} {tokenSymbols[token]}
							</SemiBoldParagraph>
							<ExtraSmallParagraph>GeekPay fee {isSmartContractPayment
								? contractFeePercent
								: '0'}%</ExtraSmallParagraph>
						</div>
						<div>
							<SemiBoldParagraph>&nbsp;</SemiBoldParagraph>
							<ExtraSmallParagraph className="text-right">
								{totalCommission} {tokenSymbols[token]}
							</ExtraSmallParagraph>
						</div>
					</section>
					<section className="pay-total">
						<h3 className="pay-h3">Total</h3>
						<div className="text-right">
							<SemiBoldParagraph>
								{payAmount} {tokenSymbols[token]}
							</SemiBoldParagraph>
							{coinPrices[tokenCoinPrices[token]].usd ? (
								<ExtraSmallParagraph>
									&#8773;{convertedAmount}
									&nbsp;
									{isFiatCurrencyToken(token)
										? TokenSymbols.NEAR
										: '$'}
								</ExtraSmallParagraph>
							) : (
								<ExtraSmallParagraph>&nbsp;</ExtraSmallParagraph>
							)}
						</div>
					</section>
				</section>
				<span className="vertical-line" />
				<section className="pay__current-wallet">
					{walletAccount && getUserProtocol(user) === protocol ? (
						<>
							<h3 className="pay-h3">Current wallet</h3>
							<Wallet token={currentToken} />
						</>
					) : null}
				</section>
			</div>
			<div className="pay-comment-wrapper">
				<Input
					label="Comment (Optional)"
					value={comment}
					onChange={setComment}
					inputProps={{
						disabled: isProceedPaymentLoading || isPaymentLoading || isUpdateInvoicesReadyToPayLoading,
					}}
				/>
			</div>
			<div className="form__buttons">
				{!(isProceedPaymentLoading || isPaymentLoading || isUpdateInvoicesReadyToPayLoading) ? (
					<Button
						type="button"
						buttonStyle={`${MEDIUM_W} ${MEDIUM_H}`}
						variant={TEXT}
						onClick={onClose}
					>
						Cancel
					</Button>
				) : null}
				<Button
					type="submit"
					buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
					variant={CONTAINED}
					onClick={onPay}
					disabled={
						isProceedPaymentLoading ||
						isPaymentLoading ||
						isCoinPricesLoading ||
						(protocol !== ProtocolEnumType.NEAR &&
							isWalletAcceptedTokensLoading) ||
						(isFiatCurrencyToken(token) && !coinPrices[tokenCoinPrices[token]].usd)
					}
				>
					Pay now
				</Button>
			</div>

			{walletAccount && (isProceedPaymentLoading || isPaymentLoading || isUpdateInvoicesReadyToPayLoading) ? (
				<TransactionProgress
					transactionTitles={TRANSACTION_TITLES_FROM}
					transactionDetails={{
						amount: `${payAmount} ${tokenSymbols[token]}`,
						from: (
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

			{walletAccount && isUpdateInvoicesReadyToPaySuccess ? (
				<TransactionSuccess
					protocol={protocol}
					transactionHash={transactionHash}
					transactions={transactions}
					transactionTitles={TRANSACTION_TITLES_FROM}
					transactionDetails={{
						amount: `${payAmount} ${tokenSymbols[token]}`,
						from: (
							<TextCopy
								text={walletAccount}
								className="bold copy-button-left text-medium"
							/>
						),
						dateTime: new Date().toLocaleString(),
						confirmations: 'complete',
					}}
					onCloseCallback={onClose}
				/>
			) : null}
			{protocol !== ProtocolEnumType.NEAR ? (
				<Dialog open={isTokenConfirmationOpen} onClose={onTokenConfirmationClose}>
					<DialogContent>
						<H2 className="m-b-half">
							Approve {tokenSymbols[token]} for transaction
						</H2>
						<p className="text-medium text-dark">
							In order to make transactions in {tokenSymbols[token]} via GeekPay, we kindly ask you to
							approve {tokenSymbols[token]} token on your {getWalletNameByProtocol(protocol)}.
							<br /><br />
							Please approve the amount of at least <span
							className="text-medium text-dark text-bold">{payAmount} {tokenSymbols[token]}</span>.
						</p>
					</DialogContent>
					<DialogActions>
						<div className="m-r-half m-b-half">
							<Button
								onClick={() => onTokenConfirmation()}
								type="button"
								variant={CONTAINED}
								buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
							>
								Cancel
							</Button>
							<Button
								onClick={() => onTokenConfirmation(true)}
								type="button"
								variant={CONTAINED}
								buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
							>
								Continue
							</Button>
						</div>
					</DialogActions>
				</Dialog>
			) : null}
			{walletAccount && receivingWallet ? (
				<Dialog open={isSameReceiverWarningOpen} onClose={onSameReceiverWarningClose}>
					<DialogContent>
						<p className="text-medium text-dark m-b-half">
							GeekPay noticed that you are trying to pay yourself.
						</p>
						<p className="text-medium text-dark m-b-half">
							Please make sure you chose the correct wallet for <span
							className="text-medium text-bold">{receiverTitle}</span> to receive your funds.
						</p>
						<p className="text-medium text-dark m-b-half">
							NB: only you can see yours wallets listed
						</p>
						<FormControl variant="standard" sx={{ minWidth: 257 }}>
							<InputLabel id="select-wallet-label">Receiving wallet</InputLabel>
							<Select
								labelId="select-wallet-label"
								id="select-wallet"
								defaultValue=""
								value={receivingWallet}
								onChange={onChangeReceivingWallet}
								disabled={isUpdateInvoicesAccountLoading}
							>
								{userWallets
									.filter((userWallet) => isERC20
										? ERC20Protocols.includes(userWallet.protocol)
										: userWallet.protocol === protocol
									)
									.map((userWallet) => (
										<MenuItem
											value={userWallet.accountId}
											key={userWallet.accountId}
										>
											{getFormattedAccount(userWallet.accountId)}
										</MenuItem>
									))}
							</Select>
						</FormControl>
					</DialogContent>
					<DialogActions>
						<div className="m-r-half m-b-half">
							<Button
								onClick={onSameReceiverWarningClose}
								type="button"
								variant={CONTAINED}
								buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
							>
								Cancel
							</Button>
							<Button
								onClick={onSameReceiverWarningContinue}
								type="button"
								variant={CONTAINED}
								buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
								disabled={isUpdateInvoicesAccountLoading || receivingWallet === walletAccount}
							>
								Continue
							</Button>
						</div>
					</DialogActions>
				</Dialog>
			) : null}
		</Article>
	)
}

export default Pay
