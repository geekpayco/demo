import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import ArticleHeaderFilters from 'components/ArticleHeaderFilters'

import Table from 'components/Table'
import buttonSettings from 'constants/buttonSettings'
import paths from 'navigation/paths'
import React, { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router'
import { ProtocolEnumType } from 'redux/invoice/types'
import {
	getInvoiceReportsRequest,
	resetInvoiceReportsFilters,
} from 'redux/invoiceReports/reducer'
import { selectInvoiceReports } from 'redux/invoiceReports/selectors'
import { ITag } from 'redux/tag/types'
import { selectUser } from 'redux/user/selectors'
import { RoleEnumType } from 'redux/user/types'
import { useEffectOnce } from 'react-use'

import {
	Article, Avatar,
	ButtonIconOptional,
	GenerateCsvButton,
	H2,
	Tags,
	ViewOnExplorer,
} from 'share'
import { formatCryptoAmountByProtocol } from 'utils/amountParser'

import {
	getCustomerRecipientTitleAvatar, getCustomInvoiceId, tokenCoinPrices,
	tokenSymbols,
} from 'utils/invoiceUtils'
import { ITEMS_PER_PAGE } from 'utils/userUtils'
import { Badge, Tooltip } from '@mui/material'
import {
	getCoinPriceSymbolForProtocol,
	getProtocolCurrency, isFiatCurrencyToken,
} from 'utils/wallets'
import { USER_PROTOCOL } from 'constants/localStorageKeys'
import { getCoinPricesRequest } from 'redux/coinPrices/reducer'
import { selectCoinPrices } from 'redux/coinPrices/selectors'

import './index.scss'

const { SECONDARY, SMALL_H } = buttonSettings

const InvoiceReports = () => {
	const navigate = useNavigate()
	const dispatch = useDispatch()

	const [searchName, setSearchName] = useState('')
	const [showTags, setShowTags] = useState<string[]>([])

	const { user } = useSelector(selectUser)
	const { coinPrices } = useSelector(selectCoinPrices)
	const { isLoading, isFirstLoading, invoiceReports, filters, total } =
		useSelector(selectInvoiceReports)

	const invoiceReportsTableHead = [
		{ title: 'Request Id' },
		{ title: user.role === RoleEnumType.CONTRACTOR ? 'Client' : 'Contractor' },
		{ title: 'Tags' },
		{ title: 'Date', isFilter: true, sortBy: 'created_at' },
		{ title: 'Amount', isFilter: true, sortBy: 'amount' },
		{ title: 'GeekPay Fee', isFilter: true, sortBy: 'fee' },
		{ title: 'Currency', isFilter: true, sortBy: 'token' },
		{ title: 'Network Fee', isFilter: true, sortBy: 'gasPrice' },
		{ title: '' },
	]

	const onDetails = (invoiceId: string) => {
		navigate(paths.invoice.replace(':invoiceId', invoiceId))
	}

	const filterByTag = (tag: ITag) => {
		dispatch(
			getInvoiceReportsRequest({
				filters: {
					tags: filters.tags?.some((item) => item.id === tag.id) ? [] : [tag],
				},
			})
		)
	}

	const invoiceReportsView = () => {
		if (isFirstLoading) {
			return (
				<tr>
					<td colSpan={42}>
						<span className="article-loader" />
					</td>
				</tr>
			)
		}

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
									<span className="text-semi-bold m-l-quarter text-ellipsis max-width-150">{title}</span>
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
							protocol={report.protocol}
							transactionHash={report.hash}
							buttonStyle={`${SECONDARY} ${SMALL_H}`}
						>
							View transaction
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
				<Tooltip
					title="According to the current exchange rate"
					placement="top"
					arrow
				>
					<span className="text-normal text-dark-grey converted-amount">
						&#126;{parseFloat(totalAmountConverted.toFixed(2))} $
					</span>
				</Tooltip>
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
				<Tooltip
					title="According to the current exchange rate"
					placement="top"
					arrow
				>
					<span className="text-normal text-dark-grey converted-amount">
						&#126;{parseFloat(totalAmountConverted.toFixed(2))} $
					</span>
				</Tooltip>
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
			<p className="h1 text-uppercase">
				<span className="h0 text-bold">
					{totalGasFormatted}
				</span>
				&nbsp;
				{currency}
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
			</p>
		)
	}

	useEffectOnce(() => {
		dispatch(
			getInvoiceReportsRequest({
				filters: {
					protocol: (localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ?? user.protocol,
				},
				isFirstLoading: isFirstLoading !== false,
			})
		)

		dispatch(
			getCoinPricesRequest()
		)
	})

	return (
		<Article className="reports">
			<>
				<ArticleHeaderFilters
					searchName={searchName}
					onChange={setSearchName}
					selector={useSelector(selectInvoiceReports)}
					updateRequest={getInvoiceReportsRequest}
					resetFilters={resetInvoiceReportsFilters}
					customFilters={<GenerateCsvButton>Export as CSV</GenerateCsvButton>}
					defaultProtocol={(localStorage.getItem(USER_PROTOCOL) as ProtocolEnumType) ?? user.protocol}
					filters
					filterByTags
					calendar
					isFiltersOpen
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

export default InvoiceReports
