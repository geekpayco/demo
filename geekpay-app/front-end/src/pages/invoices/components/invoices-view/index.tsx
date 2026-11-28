import { Badge, Tooltip } from '@mui/material'
import ArticleHeaderFilters from 'components/ArticleHeaderFilters'
import LinkUnderline from 'components/Header/LinkUnderline'
import Void from 'components/Wallet/components/Void'
import Withdraw from 'components/Wallet/components/Withdraw'
import paths from 'navigation/paths'
import React, { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import buttonSettings from 'constants/buttonSettings'

import Table from 'components/Table'
import { useSearchParams } from 'react-router-dom'
import { useEffectOnce, useUpdateEffect } from 'react-use'
import { selectInvoice } from 'redux/invoice/selectors'
import { IInvoice, IStatusType } from 'redux/invoice/types'

import { selectInvoices } from 'redux/invoices/selectors'

import {
	getInvoicesRequest,
	resetInvoicesFilters,
} from 'redux/invoices/reducer'
import { IInvoicesFilters } from 'redux/invoices/types'
import { ITag } from 'redux/tag/types'
import { selectUser } from 'redux/user/selectors'
import { RoleEnumType, TeamRoleEnumType } from 'redux/user/types'

import {
	Status,
	ButtonIconOptional,
	Tags,
	Avatar,
	InvoiceActionMenu,
} from 'share'
import PayButton from 'share/PayButton'
import IntentsPayButton from 'share/IntentsPayButton'
import IntentsWithdrawButton from 'share/IntentsWithdrawButton'

import {
	allStatuses,
	getCustomerRecipientTitleAvatar, getInvoiceToken, getInvoiceTotalAmount,
	getProtocolByToken,
	isIntentsInvoice,
	tokenSymbols,
} from 'utils/invoiceUtils'

import {
	hasCurrentSubscriptionItem,
	hasTeamUserRoles,
	ITEMS_PER_PAGE,
	stopPropagation, SubscriptionItemEnumType,
} from 'utils/userUtils'
import { protocolIcons } from 'utils/wallets'
import {
	AttachmentTwoTone,
	CheckOutlined,
	CloseOutlined,
} from '@mui/icons-material'
import RejectButton from 'share/RejectButton'
import ApproveButton from 'share/ApproveButton'
import InvoiceId from 'pages/invoice/components/InvoiceId'
import BulkIntentsPayment from 'components/BulkIntentsPayment'
import BulkPayment from 'components/BulkPayment'

const {
	PRIMARY,
	SECONDARY,
	SMALL_H,
	MARGIN_LEFT,
} =
	buttonSettings

interface Tab {
	title: string
	status: IStatusType[]
}

interface IInvoicesView {
	filterByMyUser?: string
}

const InvoicesView: React.FC<IInvoicesView> = ({ filterByMyUser }) => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const [searchParams, setSearchParams] = useSearchParams()

	const [searchName, setSearchName] = useState('')
	const [isInReviewTabActive, setIsInReviewTabActive] = useState(false)
	const [showTags, setShowTags] = useState<string[]>([])

	const { user, userTeamRoles } = useSelector(selectUser)
	const {
		isInvoiceLoading,
		isCloneInvoicesRequestSuccess,
		isUpdateInvoiceStatusComplete,
		isDeleteInvoicesRequestSuccess,
		isReviewInvoicesRequestSuccess,
		lastModifiedInvoiceId,
	} = useSelector(selectInvoice)

	const {
		isLoading,
		isFirstLoading,
		invoices,
		invoicesUserReviews,
		invoicesUserReviewsCount,
		invoicesCount,
		invoicesTotal,
		invoicesInArchive,
		filters,
	} = useSelector(selectInvoices)

	const tabs: Tab[] = [
		{
			title: 'All payment requests',
			status: allStatuses,
		},
		{
			title:
				user.role === RoleEnumType.CONTRACTOR
					? 'Paid & Closed'
					: 'Awaiting payment',
			status:
				user.role === RoleEnumType.CONTRACTOR
					? ['paid', 'closed']
					: ['readyToPay'],
		},
	]

	const invoicesTableHead = [
		{ id: 0, title: 'Created', isFilter: true, sortBy: 'created_at' },
		{ id: 1, title: '', isFilter: false },
		{ id: 2, title: user.role === RoleEnumType.CONTRACTOR
				? 'Client'
				: 'Contractor'
			, isFilter: true, sortBy: 'name' },
		{ id: 3, title: 'Id', isFilter: true, sortBy: 'invoice_id' },
		{ id: 4, title: 'Status', isFilter: true, sortBy: 'status' },
		{ id: 5, title: '', isFilter: false },
		{ id: 6, title: 'Amount', isFilter: true, sortBy: 'total_amount' },
		{ id: 7, title: 'Tags', isFilter: false },
		{ id: 8, title: '' },
	]

	const hideBatchPayment = filterByMyUser || user.role === RoleEnumType.CONTRACTOR || !hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.BATCH_PAYMENT)

	const doSearch = (searchFilters: IInvoicesFilters) => {
		dispatch(
			getInvoicesRequest({
				filters: {
					...searchFilters,
					userId: filterByMyUser,
				},
				isFirstLoading: isFirstLoading !== false,
			})
		)
	}

	const onDetails = (
		event: React.MouseEvent<HTMLElement> | null,
		invoiceId: string
	) => {
		if (event && (
			['input'].includes((event.target as HTMLElement).tagName.toLowerCase())
			|| (event.target as HTMLElement).classList.contains('MuiTooltip-tooltip')
		)) {
			return
		}

		navigate(`${paths.invoice.replace(':invoiceId', invoiceId)}${filterByMyUser ? `?goBack=${window.location.pathname}`: ''}`)
	}

	const getInvoicesCountByStatuses = (status: IStatusType[]) =>
		status.reduce((total, currentStatus) => {
			total += invoicesCount[currentStatus] ?? 0

			return total
		}, 0)

	const getTitle = (status: IStatusType[]) => {
		if (status.length === 1) {
			const [singleStatus] = status

			switch (singleStatus) {
				case 'inReview':
				case 'readyToPay':
					return 'Awaiting payment'
				default:
					return `${singleStatus[0].toUpperCase()}${singleStatus.slice(1)}`
			}
		} else if (status.length === 2) {
			return tabs[1].title
		}

		return tabs[0].title
	}

	const changeTab = (status: IStatusType[]) => {
		doSearch({ status, archive: false })
	}

	const filterByTag = (tag: ITag) => {
		dispatch(
			getInvoicesRequest({
				filters: {
					tags: filters.tags?.some((item) => item.id === tag.id) ? [] : [tag],
				},
			})
		)
	}

	const view = () => {
		if (isFirstLoading) {
			return (
				<tr>
					<td colSpan={42}>
						<span className="article-loader" />
					</td>
				</tr>
			)
		}

		if (invoices.length) {
			return invoices.map((invoice: IInvoice) => {
				const { title, avatar } = getCustomerRecipientTitleAvatar(
					user.role === RoleEnumType.CONTRACTOR
						? invoice.sender
						: invoice.receiver,
					invoice.team,
					user.role === RoleEnumType.COMPANY
						? RoleEnumType.CONTRACTOR
						: RoleEnumType.COMPANY
				)

				return (
					<tr
						className="table__row cursor-pointer"
						key={invoice.id}
						onClick={(event) => onDetails(event, invoice.id)}
					>
						<td>
							<ButtonIconOptional
								Icon={ArrowForwardIcon}
							>
									<span className="text-normal">{
										invoice.created_at
											? new Date(Date.parse(invoice.created_at)).toLocaleDateString(
												undefined,
												{
													day: 'numeric',
													month: 'short',
												},
											)
											: ''
									}</span>
							</ButtonIconOptional>
						</td>
						<td>
							{invoice?.documents?.length ? (
								<div className="flex align-items-center m-r-quarter">
									<AttachmentTwoTone />
								</div>
							) : null}
						</td>
						<td>
							<div className="flex align-items-center m-r-quarter">
								<Avatar name={title} avatar={avatar} />
								<span className="text-semi-bold m-l-quarter text-ellipsis max-width-150">{title}</span>
							</div>
						</td>
						<td>
							<InvoiceId
								className="text-semi-bold m-r-quarter"
								invoice={invoice}
								hideCopyIcon
							/>
						</td>
						<td>
							<Status
								status={invoice.status}
								className="text-small text-semi-bold"
							/>
						</td>
						<td>
							<div className="flex m-l-quarter m-r-quarter justify-end">
								{/* An Intents payment request is denominated in USD and settles on
									whichever chain the payer picks, so it has no chain to show an icon
									for - getProtocolByToken would answer NEAR here purely because
									USD_NEAR is the denomination token. */}
								{isIntentsInvoice(invoice) ? (
									<span className="text-small" title="Payable on any supported chain">
										Any
									</span>
								) : (
									<img
										className="aspect-ratio-1"
										src={protocolIcons[getProtocolByToken(invoice.token)]}
										alt="Protocol icon"
										height={18}
									/>
								)}
							</div>
						</td>
						<td>
							<div className="m-r-quarter">
								{invoice.total_amount}
								&nbsp;{tokenSymbols[invoice.token]}
							</div>
						</td>
						<td className="tags-cell">
							<div
								className="d-inline-block tags-container"
								aria-hidden
								onClick={stopPropagation}
							>
								<Tags
									invoice={invoice}
									showTags={showTags}
									filters={filters}
									setShowTags={setShowTags}
									filterByTag={filterByTag}
								/>
							</div>
						</td>
						<td>
							<div
								className="d-inline-block"
								aria-hidden
								onClick={stopPropagation}
							>
								{user.role === RoleEnumType.COMPANY ? (
									<>
										{/* Same split as the detail page: escrow invoices go through PayButton
											and the checkout page, Intents ones through their own flow. No
											receiver_account_id requirement for Intents - the treasury receives
											the funds, not the contractor's linked wallet. */}
										{invoice.status === 'readyToPay' && isIntentsInvoice(invoice) ? (
											<IntentsPayButton
												buttonStyle={`${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`}
												invoiceId={invoice.id}
												totalAmount={invoice.total_amount}
											/>
										) : null}
										{invoice.receiver_account_id
											&& invoice.status === 'readyToPay'
											&& !isIntentsInvoice(invoice) ? (
											<PayButton
												buttonStyle={`${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`}
												invoiceIds={[invoice.id]}
											>
												Pay
											</PayButton>
										) : null}
										<Void
											contract={invoice.contract}
											buttonStyle={`${SECONDARY} ${SMALL_H} ${MARGIN_LEFT}`}
											accountId={invoice.sender_account_id}
											invoiceId={invoice.id}
											invoiceStatus={invoice.status}
											invoiceToken={getInvoiceToken(invoice.token)}
											totalAmount={getInvoiceTotalAmount(invoice)}
										/>
									</>
								) : null}
								{user.role === RoleEnumType.CONTRACTOR && isIntentsInvoice(invoice)
								&& invoice.status === 'paid' ? (
									<IntentsWithdrawButton
										invoiceId={invoice.id}
										totalAmount={invoice.total_amount}
									/>
								) : null}
								{user.role === RoleEnumType.CONTRACTOR && !isIntentsInvoice(invoice)
								&& ['paid', 'closed', 'void'].includes(invoice.status) ? (
									<Withdraw
										contract={invoice.contract}
										buttonStyle={`${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`}
										accountId={invoice.receiver_account_id}
										invoiceId={invoice.id}
										invoiceStatus={invoice.status as string}
										invoiceToken={getInvoiceToken(invoice.token)}
										totalAmount={getInvoiceTotalAmount(invoice)}
									/>
								) : null}
								{invoice.status === 'inReview' && user.role === RoleEnumType.COMPANY
								&& invoice.author !== user.id
								&& hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER]) ? (
									<>
										<RejectButton
											invoiceIds={[invoice.id]}
											invoiceId={invoice.id}
											isRejected={invoicesUserReviews?.rejectedIds.includes(invoice.id)}
										>
											<Tooltip
												id={invoice.id}
												title={invoicesUserReviews?.rejectedIds.includes(invoice.id) ? 'Revoke reject' : 'Reject'}
												placement="top"
												enterDelay={0}
												disableTouchListener
												disableFocusListener
												arrow
											>
												<CloseOutlined />
											</Tooltip>
										</RejectButton>
										<ApproveButton
											invoiceIds={[invoice.id]}
											invoiceId={invoice.id}
											isApproved={invoicesUserReviews?.approvedIds.includes(invoice.id)}
										>
											<Tooltip
												id={invoice.id}
												title={invoicesUserReviews?.approvedIds.includes(invoice.id) ? 'Revoke approve' : 'Approve'}
												placement="top"
												enterDelay={0}
												disableTouchListener
												disableFocusListener
												arrow
											>
												<CheckOutlined />
											</Tooltip>
										</ApproveButton>
									</>
								) : null}
								<InvoiceActionMenu invoice={invoice} />
							</div>
						</td>
					</tr>
				)
			})
		}

		return (
			<tr>
				<td colSpan={42} className="padding text-center">
					<h3 className="text-medium">No payment requests yet</h3>
				</td>
			</tr>
		)
	}

	useEffectOnce(() => {
		const searchFilters: IInvoicesFilters = {}

		Object.entries(filters).forEach(([key]) => {
			let value = searchParams.get(key)

			if (value && decodeURIComponent(value)) {
				value = decodeURIComponent(value)

				if (!['null', 'undefined'].includes(value)) {
					// @ts-ignore
					searchFilters[key] = ['dateRange', 'status'].includes(key)
						? value.split(',')
						: value
				}
			}
		})

		setSearchName(searchFilters.searchInput ?? '')
		doSearch(searchFilters)
	})

	useUpdateEffect(() => {
		Object.entries(filters).forEach(([key, value]) => {
			if (!['page', 'userId', 'tags'].includes(key)) {
				if (value) {
					searchParams.set(key, encodeURIComponent(value))
				} else {
					searchParams.delete(key)
				}
			}
		})

		setSearchParams(searchParams)
	}, [
		filters.status,
		filters.searchInput,
		filters.sortBy,
		filters.direction,
		filters.token,
		filters.protocol,
		filters.dateRange,
		filters.archive,
	])

	useUpdateEffect(() => {
		if (filters.status?.length) {
			setIsInReviewTabActive(filters.status.every(status => status === 'inReview'))
		}
	}, [filters.status])

	useUpdateEffect(() => {
		if (filters.searchInput !== searchName && !isFirstLoading) {
			const timeoutId = setTimeout(() => {
				doSearch({ searchInput: searchName })
			}, 1000)

			return () => {
				window.clearTimeout(timeoutId)
			}
		}

		return () => {}
	}, [searchName])

	useUpdateEffect(() => {
		const timeoutId = setTimeout(() => {
			doSearch({})
		}, 1000)

		return () => {
			window.clearTimeout(timeoutId)
		}
	}, [
		isInvoiceLoading,
		isCloneInvoicesRequestSuccess,
		isUpdateInvoiceStatusComplete,
		isDeleteInvoicesRequestSuccess,
		isReviewInvoicesRequestSuccess,
	])

	useUpdateEffect(() => {
		if (lastModifiedInvoiceId) {
			onDetails(null, lastModifiedInvoiceId)
		}
	}, [
		lastModifiedInvoiceId,
	])

	useUpdateEffect(() => {
		if (user.role === RoleEnumType.CONTRACTOR
			&& getInvoicesCountByStatuses(['pending'])
		) {
			doSearch({})
		}
	}, [user.protocol, user.account_id])

	return (
		<>
			{filterByMyUser ? null : (
				<ArticleHeaderFilters
					searchName={searchName}
					onChange={setSearchName}
					selector={useSelector(selectInvoices)}
					updateRequest={getInvoicesRequest}
					resetFilters={resetInvoicesFilters}
					searcher
					calendar
					statuses
					filters
					filterByTags
				>
					<nav className="flex">
						{tabs.map((tab, i) => {
							const isInReview = i === 1 && filters.status?.every(status => status === 'inReview')
							const statuses =
								i === 0 || filters.status?.length === allStatuses.length || isInReview
									? tab.status
									: filters?.status ?? []

							return (
								<button
									key={tab.title}
									type="button"
									className={`nav__link h2 m-r ${
										filters.status?.length === statuses.length && !isInReview && !filters.archive ? 'active' : ''
									}`}
									onClick={() => changeTab(tab.status)}
								>
									{getTitle(statuses)}&nbsp;
									<Badge
										badgeContent={getInvoicesCountByStatuses(statuses)}
										showZero
										max={99}
									/>
									{filters.status?.length === statuses.length && !isInReview && !filters.archive && (
										<LinkUnderline />
									)}
								</button>
							)
						})}
						{user.role === RoleEnumType.COMPANY
						&& hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.APPROVALS)
						&& hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER])
						&& (getInvoicesCountByStatuses(['inReview']) || isInReviewTabActive) ? (
							<button
								type="button"
								className={`nav__link h2 m-r ${
									isInReviewTabActive && !filters.archive ? 'active' : ''
								}`}
								onClick={() => changeTab(['inReview'])}
							>
								In review&nbsp;
								<Badge
									badgeContent={getInvoicesCountByStatuses(['inReview'])}
									showZero
									max={99}
									className={(invoicesUserReviewsCount ?? 0) < getInvoicesCountByStatuses(['inReview']) ? 'warning-badge' : '' }
								/>
								{isInReviewTabActive && !filters.archive && (
									<LinkUnderline />
								)}
							</button>
						) : null}
						<button
							type="button"
							className={`nav__link h2 m-r ${
								filters.archive ? 'active' : ''
							}`}
							onClick={() => doSearch({ archive: true, status: allStatuses })}
						>
							Archive&nbsp;
							<Badge
								badgeContent={invoicesInArchive}
								showZero
								max={99}
							/>
							{filters.archive && (
								<LinkUnderline />
							)}
						</button>
					</nav>
				</ArticleHeaderFilters>
			)}

			{filterByMyUser || user.role === RoleEnumType.CONTRACTOR ? (
				<div className="flex margin">
					{filterByMyUser ? (
						<div className="grey-box half p-l p-r m-r-half">
							<p className="text-normal m-b-half">Total payment requests</p>

							<p className="h1">{getInvoicesCountByStatuses(filters?.status ?? [])}</p>
						</div>
					) : null}

					<div className="grey-box half p-l p-r">
						<p className="text-normal m-b-half">
							Total{' '}
							{user.role === RoleEnumType.CONTRACTOR ? 'received' : 'paid'}
						</p>

						{invoicesTotal.length ? (
							invoicesTotal.map(({ amount, token }) => (
								<p className="flex h1 align-items-center" key={token}>
									<img
										className="m-r-quarter aspect-ratio-1"
										src={protocolIcons[getProtocolByToken(token)]}
										alt="Protocol icon"
										width={24}
									/>
									<span className="h0 text-bold">{amount}</span>
									&nbsp;{tokenSymbols[token]}
								</p>
							))
						) : (
							<p className="h1">n/a</p>
						)}
					</div>
				</div>
			) : hideBatchPayment ? (
					<div className="p-t" />
				) : (
				<div className="grey-box flex justify-end align-items-center padding margin">
					<BulkPayment />
					<BulkIntentsPayment />
				</div>
			)}

			<Table
				variant="invoices-table"
				tableHeadList={invoicesTableHead}
				isFilterDisabled={!invoices.length}
				selector={useSelector(selectInvoices)}
				initialState={{
					sortBy: filters.sortBy,
					direction: filters.direction,
				}}
				showLoadMore={
					!isLoading &&
					(filters.archive
						? invoicesInArchive
						: getInvoicesCountByStatuses(filters?.status ?? [])
					) > ((filters?.page ?? 0) + 1) * ITEMS_PER_PAGE
				}
			>
				{view()}
			</Table>
		</>
	)
}

export default InvoicesView
