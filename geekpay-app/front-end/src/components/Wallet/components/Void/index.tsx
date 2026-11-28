import { IWithdrawProps } from 'components/Wallet/components/Withdraw'
import app_config from 'config/app_config'
import buttonStyles from 'constants/buttonSettings'
import {
	PREVENT_UNLOAD,
	REFUND_PROPS,
	USER_PROTOCOL,
} from 'constants/localStorageKeys'
import { TRANSACTION_TITLES_TO } from 'constants/transactionTitles'

import { useWalletSelector } from 'context/WalletSelectorContext'
import { ethers } from 'ethers'
import { useMetaMask } from 'metamask-react'
import { providers } from 'near-api-js'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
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
import { selectInvoice } from 'redux/invoice/selectors'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'

import {
	Button,
	Modal,
	Section,
	TextCopy,
	TransactionProgress,
	TransactionSuccess,
} from 'share'
import { getProtocolByToken, tokenSymbols } from 'utils/invoiceUtils'
import {
	ftVoidCall,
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
	walletList,
	ERC20Protocols,
	getWeb3Provider,
	getUserProtocol,
	isNativeWalletAccountBalanceEmpty, onCatchForWalletExtension,
} from 'utils/wallets'

import { parse } from 'uuid'
import { useUpdateEffect } from 'react-use'

import './index.scss'

export interface IVoidProps {
	invoiceId: string
	totalAmount: string
	transactionHash?: string
	gasUsed?: number
	gasPrice?: number
}

const { PRIMARY, SECONDARY, SMALL_H, MEDIUM_H, CONTAINED, MARGIN_LEFT } =
	buttonStyles

interface IVoidRequired {
	contract: string | null
	accountId: string | null | undefined
	invoiceId: string
	invoiceStatus: string
	invoiceToken: WalletAccountBalanceToken
	totalAmount: number
}

interface IVoidOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
}

interface IVoid extends IVoidRequired, IVoidOptional {}

const Void: React.FC<IVoid> = ({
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
	const voidPropsLocalStorage = localStorage.getItem(REFUND_PROPS)

	const [isModalOpen, setIsModalOpen] = useState(false)
	const [isVoidDisabled, setVoidDisabled] = useState(false)
	const [voidProps, setVoidProps] = useState(
		voidPropsLocalStorage ? JSON.parse(voidPropsLocalStorage) : {}
	)

	const [searchParams] = useSearchParams()
	const [transactionHash, setTransactionHash] = useState(
		searchParams.get('transactionHashes') || voidProps?.transactionHash || null
	)

	const { status, connect, ethereum } = useMetaMask()
	const { modal, selector } = useWalletSelector()
	const { walletName, walletIcon } = getWalletInfo(selector)

	const changeWallet = async () => {
		await Wallet.signOut(selector, walletAccount)

		dispatch(resetWalletAccount())

		setIsModalOpen(false)
	}

	const onVoid = async () => {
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
		localStorage.removeItem(REFUND_PROPS)

		setVoidProps(null)
		setTransactionHash(null)
		setIsModalOpen(false)
	}

	const onTransactionSuccess = () => {
		updateBalance(
			walletAccount as string,
			ethereum,
			protocol,
			dispatch
		)
	}

	const updateVoidProps = (props: IVoidProps) => {
		setVoidProps(props)

		localStorage.setItem(REFUND_PROPS, JSON.stringify(props))
	}

	const updateInvoiceStatus = async () => {
		const tx =
			protocol === ProtocolEnumType.NEAR
				? await getTransactionResult(transactionHash as string)
				: null

		return getTransactionDetails(
			OperationEnumType.REFUND,
			transactionHash,
			walletAccount as string,
			getWalletNameByProtocol(protocol, walletName),
			protocol,
			invoiceToken,
			-totalAmount,
			tx ? tx.transaction_outcome.outcome.gas_burnt : voidProps.gasUsed,
			tx
				? // @ts-ignore
				  tx.transaction_outcome.outcome.tokens_burnt
				: voidProps.gasPrice,
			0,
			contract as ContractEnumType
		)
	}

	const onCatchShowError = (error: any | undefined = undefined) => {
		setVoidDisabled(false)

		onCatchForWalletExtension(dispatch, error)

		localStorage.removeItem(PREVENT_UNLOAD)
	}

	const tronWithdraw = async (props: IWithdrawProps) => {
		const tronContract = await window.tronWeb.contract(
			TronAbi,
			contract || app_config.env.REACT_APP_TRON_CONTRACT as string
		)

		return tronContract
			.rollback(invoiceToken, parse(invoiceId))
			.send()
			.then(async (transaction: string) => {
				const payTx = await getTronTransactionInfo(transaction)

				setTransactionHash(transaction)

				updateVoidProps({
					...props,
					transactionHash: transaction,
					gasUsed: payTx.receipt.energy_usage_total,
					gasPrice: (payTx.fee ?? 0),
				})
			})
	}

	const doVoid = async () => {
		if (accountId && walletAccount !== accountId) {
			dispatch(
				onOpenNotification({
					notificationType: 'error',
					message: `You should use wallet used for payment:\n${getFormattedAccount(
						accountId
					)}`,
				})
			)

			return
		}

		if (isNativeWalletAccountBalanceEmpty(
			protocol,
			walletAccount as string,
			walletBalances,
			ethereum,
			dispatch,
		)) return

		setVoidDisabled(true)

		const props: IVoidProps = {
			invoiceId,
			totalAmount: totalAmount.toString(),
		}

		updateVoidProps(props)

		localStorage.setItem(PREVENT_UNLOAD, 'true')

		if (protocol === ProtocolEnumType.NEAR) {
			if (walletName === walletList[0].walletName) {
				window.onbeforeunload = null
			}

			ftVoidCall(
				contract || app_config.env.REACT_APP_NEAR_CONTRACT,
				invoiceId,
				invoiceToken
			).then((returns) => {
				if (
					returns &&
					'response' in returns &&
					Symbol.iterator in Object(returns.response)
				) {
					const [response] =
						returns.response as Array<providers.FinalExecutionOutcome>
					const { hash } = response.transaction

					setTransactionHash(hash)

					updateVoidProps({
						...props,
						transactionHash: hash,
					})
				}

				onCatchShowError()
			}).catch(onCatchShowError)
		} else if (ERC20Protocols.includes(protocol)) {
			const gasLimit = 150000
			const provider = getWeb3Provider(protocol, ethereum)
			const signer = await provider.getSigner()
			const ethContract = new ethers.Contract(
				contract || getMetaMaskContractByProtocol(protocol),
				['function rollback(address token, bytes16 invoiceId)'],
				signer
			)

			ethContract
				.rollback(invoiceToken, Array.from(parse(invoiceId)), {
					gasLimit,
				})
				.then((transaction: ethers.ContractTransactionResponse) => {
					transaction
						?.wait()
						.then(async (tx) => {
							let gasPrice = 0

							if (!tx?.gasPrice
								&& protocol === ProtocolEnumType.BSC
								&& window.ethereum
							) {
								const currentGasPrice = await window.ethereum.request({ method: 'eth_gasPrice' })

								gasPrice = parseInt(currentGasPrice ?? '', 16)
							}

							setTransactionHash(transaction.hash)

							updateVoidProps({
								...props,
								transactionHash: transaction.hash,
								gasUsed: Number(tx?.gasUsed ?? 0),
								gasPrice:
									Number(tx?.gasUsed ?? 0) * (tx?.gasPrice != null ? Number(tx.gasPrice) : gasPrice),
							})
						})
						.catch(onCatchShowError)
				})
				.catch(onCatchShowError)
		} else if (protocol === ProtocolEnumType.TRON) {
			tronWithdraw(props).catch(onCatchShowError)
		}
	}

	useEffect(() => {
		if (
			voidProps &&
			voidProps.invoiceId === invoiceId &&
			invoiceStatus !== 'void' &&
			transactionHash &&
			walletAccount
		) {
			updateInvoiceStatus().then((transactionDetails) => {
				dispatch(
					updateInvoiceStatusRequest({
						status: 'void',
						invoiceId: voidProps.invoiceId as string,
						transactionDetails,
					})
				)
			})
		}
	}, [voidProps, walletAccount, transactionHash])

	useUpdateEffect(() => {
		if (isUpdateInvoiceStatusComplete) {
			localStorage.removeItem(PREVENT_UNLOAD)
		}
	}, [isUpdateInvoiceStatusComplete])

	return (
		<>
			{invoiceStatus === 'paid' && (
				<>
					<Button
						type="button"
						variant={variant}
						buttonStyle={buttonStyle}
						onClick={onVoid}
					>
						Void
					</Button>
					{!!walletAccount && (
						<Modal
							className="without-background"
							isOpen={isModalOpen}
							onClose={() => setIsModalOpen(false)}
							component={
								<div className="void__selective-list">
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
										<Button
											type="button"
											buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
											variant={CONTAINED}
											onClick={doVoid}
											disabled={isVoidDisabled}
										>
											Void
										</Button>
									</Section>
									{((localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ?? user.protocol) === ProtocolEnumType.NEAR && (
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

									{isVoidDisabled ? (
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
								</div>
							}
						/>
					)}
				</>
			)}
			{voidProps &&
			voidProps.invoiceId === invoiceId &&
			invoiceStatus === 'void' &&
			transactionHash &&
			walletAccount ? (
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

export default Void
