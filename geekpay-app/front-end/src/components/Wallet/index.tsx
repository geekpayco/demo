import { Add, ArrowForward } from '@mui/icons-material'

import { ToggleButton, Tooltip } from '@mui/material'
import SwapinWidget from 'components/Swapin'
import MetaMaskProtocolWallet
	from 'components/Wallet/components/MetaMaskProtocolWallet'
import NearProtocolWallet from 'components/Wallet/components/NearProtocolWallet'
import TronProtocolWallet from 'components/Wallet/components/TronProtocolWallet'
import buttonStyles from 'constants/buttonSettings'
import { USER_PROTOCOL } from 'constants/localStorageKeys'

import { useWalletSelector } from 'context/WalletSelectorContext'
import paths from 'navigation/paths'

import { providers } from 'near-api-js'
import type { AccountView } from 'near-api-js/lib/providers/provider'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router'
import { useEffectOnce, useUpdateEffect } from 'react-use'

import { getCoinPricesRequest } from 'redux/coinPrices/reducer'
import { selectInvoice } from 'redux/invoice/selectors'

import { ProtocolEnumType } from 'redux/invoice/types'
import {
	getUserWalletsRequest,
	setUserAccountRequest,
	setWalletModalOpened,
} from 'redux/user/reducer'

import { selectUser } from 'redux/user/selectors'
import {
	resetWalletAccount,
	setWalletAccount,
} from 'redux/walletAccount/reducer'
import { selectWalletAccount } from 'redux/walletAccount/selectors'

import { Button, ButtonIconOptional, Section, ToggleGroupButton } from 'share'
import { isInvoiceEditable } from 'utils/invoiceUtils'
import { getWalletInfo } from 'utils/nearUtils'

import { getWalletType } from 'utils/transactions'

import {
	blockchainListTiny,
	ERC20Protocols,
	updateNearTokensBalance,
} from 'utils/wallets'
import { IUserWallet } from 'redux/user/types'
import { selectActiveWallet } from 'redux/wallet/selectors'

import InvoiceProtocolTokenSelector
	from './components/InvoiceProtocolTokenSelector'

import './index.scss'

type Account = AccountView & {
	account_id: string
}

const { PRIMARY, MEDIUM_H, BIG_W, CONTAINED } =
	buttonStyles

const Wallet: React.FC = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const { pathname } = useLocation()

	const {
		user,
		userTeamRoles,
		userWallets,
		isSetUserAccountLoading,
		isWalletModalModalOpened,
		isSetUserAccountSuccess,
	} = useSelector(selectUser)
	const { currentInvoice } = useSelector(selectInvoice)
	const { walletAccount, walletProtocol } = useSelector(selectWalletAccount)
	const activeWallet = useSelector(selectActiveWallet)

	const { selector, accountId } = useWalletSelector()
	const { walletName } = getWalletInfo(selector)

	const [protocol, setProtocol] = useState<ProtocolEnumType>(
		(localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ?? user.protocol,
	)

	const [currentWallet, setCurrentWallet] = useState<IUserWallet | null>(null)

	const onChange = (event: React.MouseEvent<HTMLElement>, value: string) => {
		if (value && Object.values(ProtocolEnumType).includes(value as ProtocolEnumType)) {
			setProtocol(value as ProtocolEnumType)

			localStorage.setItem(USER_PROTOCOL, value)
		}
	}

	const setWalletModalState = (isOpened: boolean) => {
		dispatch(
			setWalletModalOpened({ isOpened }),
		)
	}

	const isInvoiceEdit =
		currentInvoice.id !== '' &&
		currentInvoice.status === 'draft' &&
		isInvoiceEditable(currentInvoice, user, userTeamRoles) &&
		pathname === paths.invoice.replace(':invoiceId', currentInvoice.id)

	const addNewWallet = () => {
		dispatch(
			setWalletModalOpened({ isOpened: true }),
		)
	}

	const getCurrentActiveWallet = () =>
		walletAccount && walletProtocol === protocol && (userWallets.length || activeWallet)
			? (activeWallet?.accountId === walletAccount
					? activeWallet
					: userWallets.find(i => i.accountId === walletAccount) ?? null
			)
			: null

	const getCurrentWallets = () => {
		const userProtocols = [
			...new Set(userWallets.map((userWallet) => userWallet.protocol)),
		]
		const ercList = [ProtocolEnumType.BSC, ProtocolEnumType.ETH, ProtocolEnumType.POLYGON]
		const isErcInclusive = ercList.some(p => userProtocols.includes(p))

		return blockchainListTiny.filter(({ value }) => user.protocol === value
			|| userProtocols.includes(value)
			|| (isErcInclusive && ercList.includes(value))
			|| (accountId && value === ProtocolEnumType.NEAR),
		)
	}

	const getAccount = useCallback(async (): Promise<Account | null> => {
		if (!accountId) {
			return null
		}

		const { network } = selector.options
		const provider = new providers.JsonRpcProvider({ url: network.nodeUrl })

		return provider
			.query<AccountView>({
				request_type: 'view_account',
				finality: 'final',
				account_id: accountId,
			})
			.then((data) => ({
				...data,
				account_id: accountId,
			}))
	}, [accountId, selector.options])

	const toWalletPage = (id: string) => navigate(`${paths.wallet.replace(':id', id)}`)

	const walletSettingsLink = useMemo(() => currentWallet ? (
		<div className="m-t-half">
			<ButtonIconOptional
				onClick={() => toWalletPage(currentWallet.id!)}
				Icon={ArrowForward}
			>
				<span className="text-semi-bold text-ellipsis max-width-175">
					{currentWallet.name}
				</span>
			</ButtonIconOptional>
		</div>
	) : null, [currentWallet])

	useEffect(() => {
		if (protocol === ProtocolEnumType.NEAR) {
			getAccount().then((nextAccount) => {
				if (nextAccount?.account_id !== undefined) {
					updateNearTokensBalance(nextAccount.account_id, dispatch)

					dispatch(
						setWalletAccount({
							walletAccount: nextAccount.account_id,
							walletProtocol: ProtocolEnumType.NEAR,
						}),
					)
				}
			}).catch((error) => {
				// A flaky RPC or signed-out wallet must not escape as an uncaught rejection
				// (the dev overlay renders it as "[object Object]") - the panel just keeps
				// its previous state.
				console.error('[wallet] NEAR account lookup failed', error)
			})

			if (accountId && accountId !== user.account_id) {
				dispatch(
					setUserAccountRequest({
						accountId,
						protocol: ProtocolEnumType.NEAR,
						wallet: getWalletType(walletName),
					}),
				)
			}
		}

		return () => {
			dispatch(resetWalletAccount())
		}
	}, [accountId, selector, protocol])

	useEffectOnce(() => {
		dispatch(
			getUserWalletsRequest(),
		)

		dispatch(
			getCoinPricesRequest(),
		)
	})

	useUpdateEffect(() => {
		if (isSetUserAccountSuccess || activeWallet.isWalletUpdatedByActions) {
			dispatch(
				getUserWalletsRequest(),
			)
		}
	}, [isSetUserAccountSuccess, activeWallet.isWalletUpdatedByActions])

	useUpdateEffect(() => {
		if (isWalletModalModalOpened) {
			setProtocol(user.protocol)

			localStorage.setItem(USER_PROTOCOL, user.protocol)
		}
	}, [user.protocol])

	useEffect(() => {
		const cWallet = getCurrentActiveWallet()

		setCurrentWallet(cWallet ?? null)
	}, [
		walletProtocol,
		walletAccount,
		userWallets,
		activeWallet.isWalletUpdatedByActions,
	])

	return (
		<Section className="right-bars__bar m-b">
			{isInvoiceEdit ? (
				<InvoiceProtocolTokenSelector/>
			) : userWallets.length === 0 ? (
				<div className="text-center">
					<Button
						type="button"
						buttonStyle={`${PRIMARY} ${MEDIUM_H} ${BIG_W}`}
						variant={CONTAINED}
						onClick={() => setWalletModalState(true)}
					>
						Add wallet
					</Button>
				</div>
			) : (
				<>
					<div className="flex space-between">
						<ToggleGroupButton
							value={protocol}
							onChange={onChange}
							groupList={getCurrentWallets()}
						/>

						<ToggleButton
							value="add"
							onClick={addNewWallet}
							className="add-btn-wallet-widget"
						>
							<Tooltip title="Add wallet" placement="top" arrow>
								<Add/>
							</Tooltip>
						</ToggleButton>
					</div>

					{protocol !== ProtocolEnumType.BSC
						? walletSettingsLink
						: null
					}

					{protocol === ProtocolEnumType.NEAR ? (
						<NearProtocolWallet/>
					) : null}
					{ERC20Protocols.includes(protocol) ? (
						<MetaMaskProtocolWallet protocol={protocol}>
							{protocol === ProtocolEnumType.BSC ? walletSettingsLink : null}
						</MetaMaskProtocolWallet>
					) : null}
					{protocol === ProtocolEnumType.TRON ? (
						<TronProtocolWallet/>
					) : null}

					{walletAccount && ![
						ProtocolEnumType.NEAR,
						ProtocolEnumType.POLYGON,
					].includes(protocol) ? (
						<div
							className="flex width-full align-items-center justify-center m-t">
							<SwapinWidget
								userEmail={user.email}
								userWalletAddress={walletAccount}
								protocol={protocol}
								operation="SELL"
							/>
						</div>
					) : null}
				</>
			)}

			{isSetUserAccountLoading ? <span className="loader"/> : null}
		</Section>
	)
}

export default Wallet
