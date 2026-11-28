import { Clear, FilterList, FilterListOff } from '@mui/icons-material'
import SearchIcon from '@mui/icons-material/Search'
import {
	Autocomplete,
	Chip,
	CircularProgress,
	FormControl,
	IconButton,
	InputLabel,
	MenuItem,
	TextField,
} from '@mui/material'
import { SelectChangeEvent } from '@mui/material/Select/SelectInput'
import {
	ActionCreatorWithoutPayload,
	ActionCreatorWithPayload,
} from '@reduxjs/toolkit'
import match from 'autosuggest-highlight/match'
import parse from 'autosuggest-highlight/parse'
import app_config from 'config/app_config'
import {
	addDays,
	endOfDay,
	startOfDay,
	subDays,
	subMonths,
	subYears,
} from 'date-fns'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useUpdateEffect } from 'react-use'
import { IStatusType, ProtocolEnumType } from 'redux/invoice/types'
import { IInvoiceReportsState } from 'redux/invoiceReports/types'
import { IInvoicesState } from 'redux/invoices/types'
import { ITag } from 'redux/tag/types'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import DateRangePicker, {
	DateRange,
	DateRangePickerProps,
} from 'rsuite/DateRangePicker'
import apiMiddleware from 'services/api_middleware'
import { ToggleGroupButton, Button, Input, Select } from 'share'
import { allStatuses } from 'utils/invoiceUtils'
import {
	blockchainListShort,
	blockchainListAll,
	getCurrenciesByProtocol,
} from 'utils/wallets'
import { RoleEnumType, TeamRoleEnumType } from 'redux/user/types'
import { selectUser } from 'redux/user/selectors'
import { selectInvoices } from 'redux/invoices/selectors'
import { hasTeamUserRoles } from 'utils/userUtils'

import './index.scss'

interface IArticleHeaderFiltersRequired {
	children: React.ReactNode
	updateRequest: ActionCreatorWithPayload<
		Pick<IInvoicesState, 'filters'> | Pick<IInvoiceReportsState, 'filters'>
	>
	resetFilters: ActionCreatorWithoutPayload
	selector: IInvoicesState | IInvoiceReportsState
}

interface IArticleHeaderFiltersOptional {
	searcher?: boolean
	statuses?: boolean
	calendar?: boolean
	filterByTags?: boolean
	filters?: boolean

	isFiltersOpen?: boolean
	isReports?: boolean
	searchName?: string
	defaultProtocol?: ProtocolEnumType
	onChange?: (value: string) => void
	className?: string
	classNameH2?: string
	customFilters?: React.ReactNode
}

interface IArticleHeaderFiltersProps
	extends IArticleHeaderFiltersRequired,
		IArticleHeaderFiltersOptional {}

const isCompleteRange = (range: DateRange): boolean =>
	range.length === 2 &&
	range.every(date => date instanceof Date && !Number.isNaN(date.getTime()))

const ranges: NonNullable<DateRangePickerProps['ranges']> = [
	{
		label: 'today',
		value: [startOfDay(new Date()), endOfDay(new Date())],
	},
	{
		label: 'yesterday',
		value: [
			startOfDay(addDays(new Date(), -1)),
			endOfDay(addDays(new Date(), -1)),
		],
	},
	{
		label: 'Last week',
		value: [startOfDay(subDays(new Date(), 6)), endOfDay(new Date())],
	},
	{
		label: 'Last month',
		value: [startOfDay(subMonths(new Date(), 1)), endOfDay(new Date())],
	},
	{
		label: '3 months ago',
		value: [startOfDay(subMonths(new Date(), 3)), endOfDay(new Date())],
	},
	{
		label: 'Year ago',
		value: [startOfDay(subYears(new Date(), 1)), endOfDay(new Date())],
	},
]

const ArticleHeaderFilters: React.FC<IArticleHeaderFiltersProps> = ({
	updateRequest,
	resetFilters,
	selector,
	searchName = '',
	defaultProtocol = ProtocolEnumType.NOT_DEFINED,
	onChange = () => {},
	customFilters,
	children,
	searcher = false,
	statuses = false,
	calendar = false,
	filterByTags = false,
	filters = false,
	isFiltersOpen = false,
	isReports = false,
	className = '',
	classNameH2 = 'h2 flex-1',
}) => {
	const dispatch = useDispatch()

	const { user, userTeamRoles } = useSelector(selectUser)
	const { invoicesCount } = useSelector(selectInvoices)

	const [isFilterOpen, setIsFilterOpen] = useState(isFiltersOpen)
	const [dateRange, setDateRange] = useState<DateRange | null>(null)
	const [protocol, setProtocol] = useState<ProtocolEnumType>(defaultProtocol)
	const [token, setToken] = useState<WalletAccountBalanceToken>(
		WalletAccountBalanceToken.NOT_DEFINED
	)
	const [status, setStatus] = useState('')
	const [tags, setTags] = useState<ITag[]>([])
	const [tagOptions, setTagOptions] = useState<ITag[]>([])
	const [tagInputValue, setTagInputValue] = useState('')
	const [isTagsLoading, setIsTagsLoading] = useState(false)
	const [isFirstTagSearch, setIsFirstTagSearch] = useState(false)
	const [isInReviewTabActive, setIsInReviewTabActive] = useState(false)

	const onChangeProtocol = (
		event: React.MouseEvent<HTMLElement>,
		value: string | null
	) => {
		if (value === null) return

		setToken(WalletAccountBalanceToken.NOT_DEFINED)

		setProtocol(value as ProtocolEnumType)
	}

	const onChangeCurrency = (
		event: SelectChangeEvent
	) => {
		setToken(event.target.value as WalletAccountBalanceToken)
	}

	const onChangeStatus = (event: SelectChangeEvent) => {
		setStatus(event.target.value)
	}

	const onDateRangeChange = (ndr: DateRange | null) => {
		if (dateRange?.toString() !== ndr?.toString()) {
			setDateRange(ndr)

			if (ndr && !isCompleteRange(ndr)) {
				return
			}

			dispatch(
				updateRequest({
					filters: {
						dateRange: ndr ? ndr.map(dr => dr.toISOString()) : null,
					},
				})
			)
		}
	}

	const onClear = () => {
		const payload = {
			filters: {
				page: 0,
				token: WalletAccountBalanceToken.NOT_DEFINED,
				protocol: defaultProtocol,
				dateRange: null,
				tags: [],
				...(searcher
					? {
							searchInput: '',
					  }
					: {}),
				...(statuses
					? {
							status: allStatuses,
					  }
					: {}),
				archive: false,
			},
		}

		dispatch(updateRequest(payload))

		setIsFirstTagSearch(false)
		setIsInReviewTabActive(false)
	}

	const getInvoicesCountByStatus = (byStatus: IStatusType) => invoicesCount[byStatus] ?? 0

	useEffect(() => () => {
		dispatch(
			resetFilters()
		)
	}, [])

	useUpdateEffect(() => onClear(), [user.role, user.team?.id])

	useUpdateEffect(() => {
		if (selector.filters.protocol !== protocol) {
			dispatch(
				updateRequest({
					filters: {
						protocol,
					},
				})
			)
		}
	}, [protocol])

	useUpdateEffect(() => {
		if (selector.filters.token !== token) {
			dispatch(
				updateRequest({
					filters: {
						token,
					},
				})
			)
		}
	}, [token])

	useUpdateEffect(() => {
		const tagIds = tags.map((tag) => tag.id)

		if (
			selector.filters.tags?.length !== tags.length ||
			!selector.filters.tags?.every((tag) => tagIds.includes(tag.id))
		) {
			dispatch(
				updateRequest({
					filters: {
						tags,
					},
				})
			)
		}
	}, [tags])

	useUpdateEffect(() => {
		const newStatus = status ? [status] : [...allStatuses]

		if (
			(selector as IInvoicesState).filters.status?.length !==
				newStatus.length ||
			!(selector as IInvoicesState).filters.status?.every((s) =>
				newStatus.includes(s)
			)
		) {
			dispatch(
				updateRequest({
					filters: {
						status: newStatus as IStatusType[],
					},
				})
			)
		}
	}, [status])

	useUpdateEffect(() => {
		if ((selector as IInvoicesState).filters.status?.length === 1) {
			// @ts-ignore
			const [currentStatus] = selector.filters.status

			setStatus(currentStatus)
			setIsInReviewTabActive(currentStatus === 'inReview')
		} else {
			setStatus('')
			setIsInReviewTabActive(false)
		}
	}, [(selector as IInvoicesState).filters.status])

	useUpdateEffect(() => {
		setTags(selector.filters?.tags ?? [])
	}, [selector.filters.tags])

	useUpdateEffect(() => {
		if (protocol !== selector.filters.protocol) {
			if (!isFilterOpen) {
				setIsFilterOpen(true)
			}

			// @ts-ignore
			setProtocol(selector.filters.protocol)
		}
	}, [selector.filters.protocol])

	useUpdateEffect(() => {
		if (searcher && selector.filters?.searchInput !== searchName) {
			onChange(selector.filters?.searchInput ?? '')
		}
	}, [selector.filters?.searchInput])

	useUpdateEffect(() => {
		if (token !== selector.filters.token) {
			if (!isFilterOpen) {
				setIsFilterOpen(true)
			}

			// @ts-ignore
			setToken(selector.filters.token)
		}
	}, [selector.filters.token])

	useUpdateEffect(() => {
		onDateRangeChange(
			(selector.filters?.dateRange?.map((dr) => new Date(dr)) as DateRange) ??
				null
		)
	}, [selector.filters.dateRange])

	useUpdateEffect(() => {
		if (!filterByTags) return () => {}

		apiMiddleware({
			url: app_config.services.searchTag,
			method: 'POST',
			data: {
				search: tagInputValue,
			},
		}).then((response: { tags: ITag[] }) => {
			setTagOptions(response.tags)

			setIsTagsLoading(false)
		})
	}, [tagInputValue, isFirstTagSearch])

	return (
		<>
			<div
				className={`article__header flex width-full space-between align-items-center ${className}`}
			>
				<div className={`text-left ${classNameH2} flex align-items-center`}>
					{children}
				</div>

				{customFilters}

				{searcher && (
					<Input
						label={
							<>
								<SearchIcon fontSize="small" />
								Search
							</>
						}
						value={searchName}
						onChange={onChange}
						className="table__searcher"
					/>
				)}

				{filters && (
					<IconButton onClick={() => setIsFilterOpen(!isFilterOpen)}>
						{isFilterOpen ? (
							<FilterListOff />
						) : (
							<FilterList />
						)}
					</IconButton>
				)}
			</div>
			{filters && (
				<div className={`article__header ${isFilterOpen ? '' : 'd-none'}`}>
					<div className="flex width-full m-b-half space-between">
						<div className="flex flex-1">
							<ToggleGroupButton
								value={protocol}
								onChange={onChangeProtocol}
								groupList={isReports ? blockchainListShort : blockchainListAll}
							/>
						</div>

						{calendar && (
							<DateRangePicker
								placement="bottomEnd"
								character=" to "
								limitEndYear={1}
								format="dd/MM/yy"
								ranges={ranges}
								value={dateRange}
								onChange={onDateRangeChange}
							/>
						)}
					</div>

					<div className="flex width-full justify-end align-items-center m-b-half">
						{statuses ? (
							<FormControl
								variant="standard"
								sx={{ minWidth: 120, marginTop: '-10px' }}
							>
								<InputLabel id="select-status-label">Status</InputLabel>
								<Select
									labelId="select-status-label"
									id="select-status"
									value={status}
									defaultValue=""
									onChange={onChangeStatus}
								>
									<MenuItem value="">All</MenuItem>
									<MenuItem value="draft">Draft</MenuItem>
									{user.role === RoleEnumType.COMPANY
									&& hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER])
									&& (getInvoicesCountByStatus('inReview') || isInReviewTabActive) ? (
										<MenuItem value="inReview">In review</MenuItem>
									) : null}
									<MenuItem value="pending">Pending</MenuItem>
									<MenuItem value="readyToPay">Awaiting payment</MenuItem>
									<MenuItem value="paid">Paid</MenuItem>
									<MenuItem value="void">Void</MenuItem>
									<MenuItem value="closed">Closed</MenuItem>
								</Select>
							</FormControl>
						) : null}
						{protocol ? (
							<FormControl
								variant="standard"
								sx={{ minWidth: 120, marginTop: '-10px' }}
							>
								<InputLabel id="select-token-label">Currency</InputLabel>
								<Select
									labelId="select-token-label"
									id="select-token"
									value={token}
									defaultValue=""
									onChange={onChangeCurrency}
								>
									{getCurrenciesByProtocol(protocol, true)
										.filter(item => !isReports || item.value !== WalletAccountBalanceToken.USD_NEAR)
										.map(item => (
										<MenuItem value={item.value} key={item.value}>{item.label}</MenuItem>
									))}
								</Select>
							</FormControl>
						) : null}
						{filterByTags && (
							<div className="width-half">
								<Autocomplete
									value={tags}
									multiple
									filterSelectedOptions
									noOptionsText="Tags not found"
									options={tagOptions}
									onChange={(
										event: React.SyntheticEvent,
										newValue: (string | ITag)[]
									) => {
										setTags(newValue as ITag[])
									}}
									onInputChange={(event, newInputValue) => {
										setTagInputValue(newInputValue)
									}}
									filterOptions={(x) => x}
									isOptionEqualToValue={(tag, value) =>
										tag.title === value.title
									}
									getOptionLabel={(tag) => (tag as ITag).title}
									renderValue={(rTags: ITag[], getItemProps) =>
										rTags.map((tag, index) => (
											<Chip
												{...getItemProps({ index })}
												variant="outlined"
												label={tag.title}
												className="tag-chip tag-chip_correct"
												deleteIcon={<Clear fontSize="small" />}
											/>
										))
									}
									renderInput={(params) => (
										<TextField
											{...params}
											variant="standard"
											label="Tags"
											onFocus={() =>
												!isFirstTagSearch && setIsFirstTagSearch(true)
											}
											slotProps={{
												...params.slotProps,
												input: {
													...params.slotProps.input,
													endAdornment: (
														<>
															{isTagsLoading ? (
																<CircularProgress size={24} thickness={5} />
															) : null}
															{params.slotProps.input.endAdornment}
														</>
													),
												},
											}}
										/>
									)}
									renderOption={(props, option, { inputValue }) => {
										const matches = match(option.title, inputValue, {
											insideWords: true,
										})
										const parts = parse(option.title, matches)

										return (
											<li {...props}>
												<div>
													{parts.map((part, index) => (
														<span
															key={part.text + index.toString()}
															className={`${part.highlight ? 'text-bold' : ''}`}
														>
															{part.text}
														</span>
													))}
												</div>
											</li>
										)
									}}
								/>
							</div>
						)}

						<div className="flex flex-1 justify-end">
							<Button
								type="button"
								buttonStyle="margin-left"
								variant="text"
								onClick={onClear}
							>
								Clear filters
							</Button>
						</div>
					</div>
				</div>
			)}
		</>
	)
}

export default ArticleHeaderFilters
