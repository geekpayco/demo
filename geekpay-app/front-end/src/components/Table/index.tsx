import { ActionCreatorWithPayload } from '@reduxjs/toolkit'
import React, { useState } from 'react'
import { useDispatch } from 'react-redux'

import SwapVertIcon from '@mui/icons-material/SwapVert'
import ArrowRightAltIcon from '@mui/icons-material/ArrowRightAlt'
import { IconButton } from '@mui/material'
import { useUpdateEffect } from 'react-use'

import { getInvoicesRequest } from 'redux/invoices/reducer'
import { IInvoicesFilters, IInvoicesState } from 'redux/invoices/types'
import { IInvoiceReportsState } from 'redux/invoiceReports/types'
import { ExpandMore } from '@mui/icons-material'

import TableHead from './TableHead'

import './index.scss'

type TaleHeadList = {
	id?: number
	title: string
	isFilter?: boolean
	sortBy?: string
}

interface ITableRequired {
	variant: string
	children: React.ReactNode
	tableHeadList: TaleHeadList[]
}

interface ITableOptional {
	isFilterDisabled?: boolean
	showLoadMore?: boolean
	TableHeadComponentExtra?: React.ReactNode | null
	updateRequest?: ActionCreatorWithPayload<
		Pick<IInvoicesState, 'filters'> | Pick<IInvoiceReportsState, 'filters'>
	>
	initialState?: Pick<IInvoicesFilters, 'sortBy' | 'direction'>
	selector?: IInvoicesState | IInvoiceReportsState
}

interface ITableProps extends ITableRequired, ITableOptional {}

const directionVariants = ['', 'asc', 'desc']

const Table: React.FC<ITableProps> = ({
	variant,
	children,
	tableHeadList,
	selector,
	initialState = {
		sortBy: '',
		direction: '',
	},
	updateRequest = getInvoicesRequest,
	TableHeadComponentExtra = null,
	isFilterDisabled = true,
	showLoadMore = false,
}) => {
	const dispatch = useDispatch()
	const [filters, setFilters] = useState({ ...initialState })

	const onChangeFilters = (sortBy: string) => {
		setFilters((prevState) => {
			if (prevState.sortBy === sortBy) {
				const directionVariant = directionVariants.findIndex(
					(directVariant) => directVariant === prevState.direction
				)
				const filtersData =
					directionVariant === 2
						? { direction: '', sortBy: '' }
						: { direction: directionVariants[directionVariant + 1] }

				return { ...prevState, ...filtersData }
			}

			return { ...prevState, sortBy, direction: directionVariants[1] }
		})
	}

	const onLoadMore = () => {
		dispatch(
			updateRequest({
				filters: {
					page: (selector?.filters.page ?? 0) + 1,
				},
			})
		)
	}

	useUpdateEffect(() => {
		setFilters({ ...initialState })
	}, [initialState.sortBy, initialState.direction])

	useUpdateEffect(() => {
		if (selector) {
			if (filters.sortBy !== selector.filters.sortBy
				|| filters.direction !== selector.filters.direction) {
				dispatch(updateRequest({ filters }))
			}
		}
	}, [filters.sortBy, filters.direction])

	return (
		<table className={`table ${variant}`}>
			<TableHead variant={variant}>
				{TableHeadComponentExtra}
				{tableHeadList.map(({ id, title, isFilter, sortBy }, index) => (
					// eslint-disable-next-line react/no-array-index-key
					<th key={`${id || index}`}>
						{title}
						{isFilter && sortBy && (
							<IconButton
								className="table__head__filter-icon-button"
								onClick={() => onChangeFilters(sortBy)}
								disabled={isFilterDisabled}
							>
								{filters.sortBy === sortBy && filters.direction !== '' ? (
									<ArrowRightAltIcon
										className={`table__head__filter-arrow-icon table__head__filter-arrow-icon_${filters.direction}`}
									/>
								) : (
									<SwapVertIcon />
								)}
							</IconButton>
						)}
					</th>
				))}
			</TableHead>
			<tbody className="table-body">
				{children}
				{showLoadMore && (
					<tr className="table__row cursor-pointer">
						<td
							colSpan={42}
							onClick={onLoadMore}
							aria-hidden
						>
							<p className="width-full text-uppercase text-bold h4 flex align-items-center justify-center">
								Load more <ExpandMore fontSize="large" />
							</p>
						</td>
					</tr>
				)}
			</tbody>
		</table>
	)
}

export default React.memo(Table)
