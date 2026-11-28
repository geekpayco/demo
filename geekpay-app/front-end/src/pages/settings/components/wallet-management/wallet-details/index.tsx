import {
	ArrowBack,
	DownloadRounded,
	ImportExportRounded,
	UploadRounded
} from '@mui/icons-material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import FileCopyOutlinedIcon from '@mui/icons-material/FileCopyOutlined';
import { IconButton, Input, MenuItem, Tooltip, FormControl, Badge } from '@mui/material';
import { SelectChangeEvent } from '@mui/material/Select/SelectInput';
import ArticleHeader from 'components/ArticleHeader';
import ArticleHeaderFilters from 'components/ArticleHeaderFilters';
import Table from 'components/Table';
import buttonStyles from 'constants/buttonSettings';
import { USER_PROTOCOL } from 'constants/localStorageKeys';
import paths from 'navigation/paths';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router';
import { selectCoinPrices } from 'redux/coinPrices/selectors';
import { ProtocolEnumType } from 'redux/invoice/types';
import { getInvoiceReportsRequest, resetInvoiceReportsFilters } from 'redux/invoiceReports/reducer';
import { selectInvoiceReports } from 'redux/invoiceReports/selectors';
import { onOpenNotification } from 'redux/notification/reducer';
import { ITag } from 'redux/tag/types';
import { selectUser } from 'redux/user/selectors';
import { RoleEnumType, WalletTransactionRoleEnumType } from 'redux/user/types';
import {
	getWalletByAccIdRequest,
	updateWalletDataRequest
} from 'redux/wallet/reducer';
import { selectActiveWallet } from 'redux/wallet/selectors';
import {
	Article,
	Avatar,
	Button,
	ButtonIconOptional,
	CheckBox,
	Tags,
	Select,
	ViewOnExplorer,
	WalletStatus, GenerateCsvButton, H2
} from 'share';
import { formatCryptoAmountByProtocol } from 'utils/amountParser';
import {
	getCustomerRecipientTitleAvatar,
	getCustomInvoiceId, tokenCoinPrices,
	tokenSymbols
} from 'utils/invoiceUtils';
import { ITEMS_PER_PAGE } from 'utils/userUtils';
import {
	getCoinPriceSymbolForProtocol,
	getProtocolCurrency,
	getTruncatedHashSixDigitsEnding,
	getWalletIcon,
	isFiatCurrencyToken
} from 'utils/wallets';

const {
	PRIMARY,
	MEDIUM_H,
	CONTAINED,
	MARGIN_LEFT,
	SECONDARY,
	TEXT
} = buttonStyles

export interface IDraftValue {
	active?: boolean,
	name?: string,
	type?: WalletTransactionRoleEnumType
}

const WalletDetails = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()

	const { id } = useParams();
	const { user } = useSelector(selectUser)
	const wallet = useSelector(selectActiveWallet);
	const { isLoading, isFirstLoading, invoiceReports, filters, total } =
		useSelector(selectInvoiceReports)
	const { coinPrices } = useSelector(selectCoinPrices)
	const [isEditMode, toggleEditMode] = useState(false)
	const [isActive, setIsActive] = useState<boolean>(false)
	const [newWalletName, setNewWalletName] = useState('')
	const [type, changeType] = useState<WalletTransactionRoleEnumType>(wallet.type ?? WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH)
	const [showTags, setShowTags] = useState<string[]>([])
	const [currentWallet, setCurrentWallet] = useState(wallet)
	const [searchName, setSearchName] = useState('')

	if (!id) {
		navigate(paths.wallets)
	}

	const changeWalletNameHandler = (e: React.ChangeEvent<HTMLInputElement>) => {
		const { value } = e.target
		setNewWalletName(value)
	}

	const changeWalletTypeHandler = (e: SelectChangeEvent) => {
		changeType(e.target.value as WalletTransactionRoleEnumType)
	}

	const saveChanges = () => {
		try {
			dispatch(
				updateWalletDataRequest({
					...currentWallet,
					name: newWalletName,
					active: isActive,
					type
				})
			)

			toggleEditMode(false);
		} catch (err) {
			toggleEditMode(false);
		}
	}

	const discardChanges = () => {
		toggleEditMode(false);
	}

	const onGoBack = () => {
		navigate(paths.wallets)
	}

	const onCopy = (e: React.MouseEvent<HTMLElement>, text: string) => {
		e.stopPropagation();

		navigator.clipboard.writeText(text).finally()

		dispatch(
			onOpenNotification({
				message: 'Wallet name copied',
				notificationType: 'success',
			})
		)
	}

	const filterByTag = (tag: ITag) => {
		dispatch(
			getInvoiceReportsRequest({
				filters: {
					tags: filters.tags?.some((item) => item.id === tag.id) ? [] : [tag],
					account: wallet.accountId,
				},
			})
		)
	}
	const totalAmountView = () => {
		if (!total.amounts.length) {
			return (
				<p className="h1">n/a</p>
			)
		}

		const totalAmountConverted = total.amounts.reduce((c, {
			amount,
			token,
		}) => c + (isFiatCurrencyToken(token)
				? 1
				: coinPrices[tokenCoinPrices[token]].usd
		) * amount, 0)

		return (
			<>
				{total.amounts.map(({ amount, token }) => (
					<p className="h1" key={token}>
						<span className="h0 text-bold">{amount}</span>
						&nbsp;{tokenSymbols[token]}
					</p>
				))}
				<div className="flex width-full justify-end">
					<Tooltip
						title="According to the current exchange rate"
						placement="top"
						arrow
					>
						<span className="text-normal text-dark-grey converted-amount">
							&#126;{parseFloat(totalAmountConverted.toFixed(2))} $
						</span>
					</Tooltip>
				</div>
			</>
		)
	}

	const totalGeekPayFeeView = () => {
		if (!total.amounts.length) {
			return (
				<p className="h1">n/a</p>
			)
		}

		const totalAmountConverted = total.amounts.reduce((c, {
			fee,
			token,
		}) => c + (isFiatCurrencyToken(token)
				? 1
				: coinPrices[tokenCoinPrices[token]].usd
		) * fee, 0)

		return (
			<>
				{total.amounts.map(({ fee, token }) => (
					<p className="h1" key={token}>
									<span className="h0 text-bold">
										{user.role === RoleEnumType.COMPANY ? fee : 0}
									</span>
						&nbsp;{tokenSymbols[token]}
					</p>
				))}
				<div className="flex width-full justify-end">
					<Tooltip
						title="According to the current exchange rate"
						placement="top"
						arrow
					>
						<span className="text-normal text-dark-grey converted-amount">
							&#126;{parseFloat(totalAmountConverted.toFixed(2))} $
						</span>
					</Tooltip>
				</div>
			</>
		)
	}

	const totalNetworkFeeView = () => {
		if (!total.amounts.length) {
			return (
				<p className="h1">n/a</p>
			)
		}

		const totalGas = total.amounts.reduce((c, p) => c + +p.gas, 0)
		const protocol = filters.protocol ?? ProtocolEnumType.NEAR
		const totalGasFormatted = formatCryptoAmountByProtocol(
			totalGas,
			protocol,
			4
		)

		const coinPriceKey = getCoinPriceSymbolForProtocol(protocol)
		const coinPrice = coinPrices[coinPriceKey].usd

		const currency = getProtocolCurrency(filters.protocol ?? ProtocolEnumType.NEAR)

		return (
			<>
				<p className="h1 text-uppercase">
					<span className="h0 text-bold">
						{totalGasFormatted}
					</span>
					&nbsp;
					{currency}
				</p>
				<div className="flex width-full justify-end">
					{coinPrice ? (
						<Tooltip
							title="According to the current exchange rate"
							placement="top"
							arrow
						>
							<span className="text-normal text-dark-grey converted-amount">
								&#126;{parseFloat((coinPrice * +totalGasFormatted).toFixed(2))} $
							</span>
						</Tooltip>
					) : null}
				</div>
			</>
		)
	}

	useEffect(() => {
		setIsActive(wallet!.active!)
	}, [wallet]);

	useEffect(() => {
		if (id) {
			dispatch(getWalletByAccIdRequest(id))
		}
	}, [id])

	useEffect(() => {
		if (wallet) {
			setCurrentWallet(wallet)

			if (wallet.type) {
				changeType(wallet.type)
			}
		}
	}, [wallet])

	useEffect(() => {
		if (isEditMode) {
			setNewWalletName(currentWallet?.name || '')
		}
	}, [isEditMode])

	useEffect(() => {
		if (wallet.accountId) {
			dispatch(
				getInvoiceReportsRequest({
					filters: {
						protocol: wallet.protocol,
						account: wallet.accountId,
					},
					isFirstLoading: isFirstLoading !== false,
				})
			)
		}
	}, [wallet.accountId])

	const renderWalletDetailsView = () => {
		if (currentWallet) {
			return (
				<ArticleHeader classNameH2="h2 article__h2">
						<IconButton onClick={onGoBack} className="article__header__back">
							<ArrowBack className="article__header__back-arrow" />
						</IconButton>

						<div className="flex align-items-center p-r-half">
							<Tooltip title={currentWallet.wallet} placement="top" arrow>
								<img
									src={getWalletIcon(currentWallet.wallet)}
									alt=""
									height={20}
								/>
							</Tooltip>

							<div className="m-l-half text-ellipsis max-width-150">
								{isEditMode ? (
									<Input
										className="max-width-150 m-b-quarter"
										value={newWalletName}
										onChange={changeWalletNameHandler}
									/>
								) : (
									<span className="text-semi-bold m-b-quarter">{currentWallet.name}</span>
								)}

								<br />

								<span
									className="flex align-items-center"
									aria-hidden
									onClick={e => onCopy(e, currentWallet.accountId)}
								>
									<span
										className="text-small text-dark-grey">
										{currentWallet.accountId.length > 21 ?
											getTruncatedHashSixDigitsEnding(currentWallet.accountId)
											: currentWallet.accountId
										}
									</span>

									<IconButton className="text-copy__copy-button">
										<FileCopyOutlinedIcon />
									</IconButton>
								</span>
							</div>
						</div>

						{isEditMode ? (
							<FormControl
								variant="standard"
								sx={{ minWidth: 120, marginTop: '-10px' }}
							>
								<Select
									labelId="type"
									value={type}
									id="type"
									onChange={changeWalletTypeHandler}
									defaultValue=""
								>
									<MenuItem
										value={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_SENDER}
										key={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_SENDER}
									>
										<div className="flex align-items-center text-small">
											Send&nbsp;<UploadRounded />
										</div>
									</MenuItem>
									<MenuItem
										value={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_RECEIVER}
										key={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_RECEIVER}
									>
										<div className="flex align-items-center text-small">
											Receive&nbsp;<DownloadRounded />
										</div>
									</MenuItem>
									<MenuItem
										value={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH}
										key={WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH}
									>
										<div className="flex align-items-center text-small">
											Send&nbsp;&amp;&nbsp;Receive&nbsp;<ImportExportRounded />
										</div>
									</MenuItem>
								</Select>
							</FormControl>
						) : (
							<div className="flex">
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_SENDER ? (
									<div className="flex align-items-center text-small">
										Send&nbsp;<UploadRounded />
									</div>
								) : null}
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_RECEIVER ? (
									<div className="flex align-items-center text-small">
										Receive&nbsp;<DownloadRounded />
									</div>
								) : null}
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH ? (
									<div className="flex align-items-center text-small">
										Send&nbsp;&amp;&nbsp;Receive&nbsp;<ImportExportRounded />
									</div>
								) : null}
							</div>
						)}

						{isEditMode ? (
							<div className="flex m-l-half">
								<CheckBox
									className="medium m-r-quarter"
									id="isActive"
									onClick={(active) => {
										setIsActive(active)
									}}
									checked={isActive}
								>
									<span className="p-r-half text-small">
										{isActive ? 'Active' : 'Inactive'}
									</span>
								</CheckBox>
							</div>
						) : (
							<div className="m-l-half">
								<WalletStatus
									className="text-small"
									status={currentWallet.active ? 'active' : 'inactive'} />
							</div>
						)}

						<div className="top-buttons">
							{isEditMode ? (
								<div className="flex">
									<Button
										type="button"
										buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
										variant={CONTAINED}
										onClick={discardChanges}
									>
										Cancel
									</Button>
									<Button
										type="button"
										buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
										variant={CONTAINED}
										onClick={saveChanges}
										disabled={wallet.isUpdateWalletDataLoading}
									>
										Save
									</Button>
								</div>
							) : (
								<Button
									type="button"
									buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
									variant={CONTAINED}
									onClick={() => toggleEditMode(!isEditMode)}
								>
									Edit
								</Button>
							)}
						</div>
					</ArticleHeader>
			)
		}

		return null
	}

	const onDetails = (invoiceId: string) => {
		navigate(paths.invoice.replace(':invoiceId', invoiceId))
	}
	const invoiceReportsView = () => {
		if (invoiceReports.length) {
			return invoiceReports.map((report) => (
				<tr className="table__row" key={report.id}>
					<td>
						<div className="flex-column align-items-start">
							{report.invoices.map((invoice, i) => (
								<ButtonIconOptional
									key={invoice.id}
									onClick={() => onDetails(invoice.id)}
									Icon={ArrowForwardIcon}
									buttonStyle={i > 0 ? 'margin-top' : ''}
								>
									{getCustomInvoiceId(invoice)}
								</ButtonIconOptional>
							))}
						</div>
					</td>
					<td>
						{report.invoices.map((invoice, i) => {
							const { title, avatar } = getCustomerRecipientTitleAvatar(
								user.role === RoleEnumType.CONTRACTOR
									? invoice.sender
									: invoice.receiver,
								report.team,
								user.role === RoleEnumType.COMPANY
									? RoleEnumType.CONTRACTOR
									: RoleEnumType.COMPANY
							)

							return (
								<div
									key={invoice.id}
									className={`flex align-items-center text-bold${
										i > 0 ? ' m-t-half' : ''
									}`}
								>
									<Avatar name={title} avatar={avatar} />
									<span
										className="text-semi-bold m-l-quarter text-ellipsis max-width-150">{title}</span>
								</div>
							)
						})}
					</td>
					<td className="tags-cell">
						{report.invoices.map((invoice, i) => (
							<div className={i > 0 ? ' m-t-half' : ''} key={invoice.id}>
								<div className="d-inline-block tags-container">
									<Tags
										invoice={invoice}
										showTags={showTags}
										filters={filters}
										setShowTags={setShowTags}
										filterByTag={filterByTag}
									/>
								</div>
							</div>
						))}
					</td>
					<td>
						{new Date(Date.parse(report.created_at)).toLocaleDateString(
							undefined,
							{
								day: 'numeric',
								month: 'short',
							}
						)}
					</td>
					<td className="text-bold">{report.amount}</td>
					<td>{user.role === RoleEnumType.COMPANY ? report.fee : 0}</td>
					<td>{tokenSymbols[report.token]}</td>
					<td className="text-uppercase">
						{formatCryptoAmountByProtocol(
							report.gasPrice,
							filters.protocol ?? (ProtocolEnumType.NEAR as ProtocolEnumType),
							4
						)}
						&nbsp;{getProtocolCurrency(filters.protocol ?? ProtocolEnumType.NEAR)}
					</td>
					<td>
						<ViewOnExplorer
							variant={`${TEXT}`}
							protocol={report.protocol}
							transactionHash={report.hash}
							buttonStyle=""
						>
							<span />
						</ViewOnExplorer>
					</td>
				</tr>
			))
		}

		return (
			<tr>
				<td colSpan={42} className="padding text-center">
					<h3 className="text-medium">
						{isFirstLoading
							? 'No reports found for selected range and blockchain'
							: 'The search did not yield any results'}
					</h3>
				</td>
			</tr>
		)
	}

	const invoiceReportsTableHead = [
		{ title: 'Request Id' },
		{ title: user.role === RoleEnumType.CONTRACTOR ? 'Client' : 'Contractor' },
		{ title: 'Tags' },
		{ title: 'Date' },
		{ title: 'Amount'},
		{ title: 'GeekPay Fee'},
		{ title: 'Currency'},
		{ title: 'Network Fee'},
		{ title: '' },
	]

	return (
		<Article className="min-height-0">
			<>
				{renderWalletDetailsView()}
				<ArticleHeaderFilters
					searchName={searchName}
					onChange={setSearchName}
					selector={useSelector(selectInvoiceReports)}
					updateRequest={getInvoiceReportsRequest}
					resetFilters={resetInvoiceReportsFilters}
					customFilters={<GenerateCsvButton>Export as CSV</GenerateCsvButton>}
					defaultProtocol={(localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ?? user.protocol}
					isFiltersOpen={false}
					filters
					filterByTags
					calendar
					isReports
				>
					<div className="reports-title">
						<H2 className="flex align-items-center">
							Transactions&nbsp;
							<Badge
								badgeContent={total.count}
								showZero
								max={99}
							/>
						</H2>
					</div>
				</ArticleHeaderFilters>
				<div className="flex m-t m-b">
					<div className="grey-box half m-l-half p-l p-r position-relative">
						<p className="text-normal m-b-half">Total amount</p>

						{totalAmountView()}
					</div>

					<div className="grey-box half m-l-half m-r-half p-l p-r position-relative">
						<p className="text-normal m-b-half">Total GeekPay Fee</p>

						{totalGeekPayFeeView()}
					</div>

					<div className="grey-box half m-r-half p-l p-r position-relative">
						<p className="text-normal m-b-half">Total Network Fee</p>

						{totalNetworkFeeView()}
					</div>
				</div>
				<Table
					variant="invoice-reports-table"
					tableHeadList={invoiceReportsTableHead}
					selector={useSelector(selectInvoiceReports)}
					isFilterDisabled={!invoiceReports.length}
					updateRequest={getInvoiceReportsRequest}
					showLoadMore={
						!isLoading && total.count > ((filters?.page ?? 0) + 1) * ITEMS_PER_PAGE
					}
				>
					{invoiceReportsView()}
				</Table>
			</>
		</Article>
	)
}

export default WalletDetails
