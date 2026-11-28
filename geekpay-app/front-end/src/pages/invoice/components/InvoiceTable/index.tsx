import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { IInvoice } from 'redux/invoice/types'

import {
	setCurrentInvoiceTotalAmount,
	setCurrentInvoiceTokens,
} from 'redux/invoice/reducer'

import { Clear } from '@mui/icons-material'

import {
	Button,
	ButtonIconOptional,
	ExtraSmallParagraph,
	SemiBoldParagraph,
} from 'share'
import {
	getProtocolByToken,
	tokenCoinPrices,
	tokenSymbols,
} from 'utils/invoiceUtils'
import { isFiatCurrencyToken, protocolIcons } from 'utils/wallets'

import { selectCoinPrices } from 'redux/coinPrices/selectors'
import {
	TokenSymbols,
} from 'redux/walletAccount/types'
import InvoiceTableRow, { IInvoiceTableRowData } from './InvoiceTableRow'

import './index.scss'

const invoiceHeadList = [
	{ id: 0, title: '#' },
	{ id: 1, title: 'Description' },
	{ id: 2, title: 'Qty' },
	{ id: 3, title: 'Unit price' },
	{ id: 4, title: 'Amount' },
	{ id: 5, title: '' }, // {x} column
]

interface IInvoiceTableData {
	id: number
	data: IInvoiceTableRowData
}

const defaultRowData: IInvoiceTableRowData = {
	description: '',
	qty: '1',
	unitPrice: '0',
	amount: 0,
}

const invoiceRowAdapter = (invoice: IInvoice): IInvoiceTableData[] =>
	invoice.tokens[invoice.token]?.units.map((rowData, index) => ({
		id: index,
		data: rowData,
	})) || [{ id: 0, data: defaultRowData }]

const createRows = (rowsLength: number) =>
	new Array(rowsLength).fill({}).map((_, i) => ({ id: i }))

interface IInvoiceTable {
	isInvoiceCreate: boolean
	currentInvoice: IInvoice
	totalAmount: number
	setTotalAmount: (totalAmount: number) => void
}

const InvoiceTable: React.FC<IInvoiceTable> = ({
	isInvoiceCreate,
	currentInvoice,
	totalAmount,
	setTotalAmount,
}) => {
	const dispatch = useDispatch()

	const { coinPrices } = useSelector(selectCoinPrices)

	const invoiceTableData = useRef<IInvoiceTableData[]>(
		invoiceRowAdapter(currentInvoice)
	)

	const [invoiceTableRows, setInvoiceTableRows] = useState(
		useMemo(
			() =>
				createRows(
					currentInvoice.tokens[currentInvoice.token]?.units.length || 1
				),
			[currentInvoice]
		)
	)
	const [newId, setNewId] = useState(0)

	const addInvoiceTableRow = () => {
		const id =
			invoiceTableRows.length > newId ? invoiceTableRows.length : newId + 1

		setNewId(id)
		setInvoiceTableRows((prevState) => [...prevState, { id }])

		invoiceTableData.current.push({ id, data: defaultRowData })
	}

	const getUnits = () => ({
		units: invoiceTableData.current
			.map((row) => row.data)
			.filter((data, i, all) => all.length === 1 || !!data.amount),
	})

	const setInvoiceTableData = (
		rowId: number,
		invoiceTableRowData: IInvoiceTableRowData
	) => {
		const invoiceTableRowElement = invoiceTableData.current.find(
			(rowData) => rowData.id === rowId
		) || {
			data: [],
		}

		invoiceTableRowElement.data = invoiceTableRowData

		dispatch(setCurrentInvoiceTokens(getUnits()))
	}

	const onChangeRowAmount = (rowId: number, rowAmount = 0) => {
		let totalAmountByRows = invoiceTableData.current.reduce(
			(total, nextRow) =>
				total + (nextRow.id === rowId ? rowAmount : nextRow.data.amount),
			0
		)
		totalAmountByRows = parseFloat(totalAmountByRows.toFixed(2))

		dispatch(
			setCurrentInvoiceTotalAmount({
				total: totalAmountByRows,
			})
		)

		setTotalAmount(totalAmountByRows)
	}

	const onDeleteRow = (rowId: number) => {
		if (invoiceTableRows.length > 1) {
			setInvoiceTableRows((prevState) => [
				...prevState.filter(({ id }) => id !== rowId),
			])
		}
	}

	const isInvoiceTableDataExists = (rowId: number): boolean =>
		invoiceTableData.current.some(({ id }) => rowId === id)
	const getInvoiceTableDataById = (
		rowId: number
	): IInvoiceTableData | undefined =>
		invoiceTableData.current.find(({ id }) => rowId === id)

	const onUnitPriceKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Enter') {
			const { target } = event
			// @ts-ignore
			if ('value' in target && target.value && target.value !== '0') {
				addInvoiceTableRow()
			}
		}
	}

	useEffect(() => {
		setTotalAmount(currentInvoice?.total_amount ?? 0)
	}, [])

	useEffect(() => {
		if (invoiceTableRows.length) {
			const rowIds: number[] = invoiceTableRows.map(({ id }) => id)
			const oldRowIndex = invoiceTableData.current.findIndex(
				({ id }) => !rowIds.includes(id)
			)

			if (oldRowIndex !== -1) {
				invoiceTableData.current.splice(oldRowIndex, 1)

				dispatch(setCurrentInvoiceTokens(getUnits()))

				onChangeRowAmount(-1)
			}
		}
	}, [invoiceTableRows])

	return (
		<>
			<table className="invoice__table">
				<thead>
					<tr
						className={`invoice__table__columns ${
							isInvoiceCreate ? 'with-action' : 'underline'
						}`}
					>
						{invoiceHeadList.map(({ id, title }, index) =>
							!isInvoiceCreate &&
							invoiceHeadList.length === index + 1 ? null : (
								<th key={id}>{title}</th>
							)
						)}
					</tr>
				</thead>
				<tbody>
					{isInvoiceCreate
						? invoiceTableRows.map(({ id }, index) =>
								isInvoiceTableDataExists(id) ? (
									<tr key={id} className="invoice__table__row with-action">
										<td>{index + 1}</td>
										<InvoiceTableRow
											rowId={id}
											token={currentInvoice.token}
											setInvoiceTableData={setInvoiceTableData}
											onChangeRowAmount={onChangeRowAmount}
											// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
											defaultRowData={getInvoiceTableDataById(id)!.data}
											onUnitPriceKeyDown={onUnitPriceKeyDown}
										/>
										<td>
											<ButtonIconOptional
												onClick={() => onDeleteRow(id)}
												Icon={
													index > 0 || invoiceTableRows.length > 1
														? Clear
														: null
												}
												tabIndex={-1}
											/>
										</td>
									</tr>
								) : null
						  )
						: currentInvoice.tokens[currentInvoice.token]?.units.map(
								({ description, qty, unitPrice, amount }, index) => (
									// eslint-disable-next-line react/no-array-index-key
									<tr key={index} className="invoice__table__row underline">
										<td>
											<SemiBoldParagraph>{index + 1}</SemiBoldParagraph>
										</td>
										<td>
											<SemiBoldParagraph>{description}</SemiBoldParagraph>
										</td>
										<td>
											<span>{qty}</span>
										</td>
										<td>
											<span>{unitPrice}</span>
										</td>
										<td>
											<SemiBoldParagraph>
												{amount} {tokenSymbols[currentInvoice.token]}
											</SemiBoldParagraph>
										</td>
									</tr>
								)
						  )}
				</tbody>
			</table>
			<div className="invoice__total__wrapper flex flex-1 space-between width-full">
				{isInvoiceCreate && (
					<Button
						type="button"
						variant="text"
						buttonStyle={' '}
						onClick={addInvoiceTableRow}
						tabIndex={-1}
					>
						&#43; add new item
					</Button>
				)}
				<section
					className={`invoice__total space-between align-items-center ${
						isInvoiceCreate ? '' : 'underline'
					}`}
				>
					<span className="text-dark-grey">Total Amount:</span>
					<div className="h2 flex text-semi-bold align-items-center">
						<img
							className="m-l-half m-r-quarter aspect-ratio-1"
							src={protocolIcons[getProtocolByToken(currentInvoice.token)]}
							alt="Protocol icon"
							height={24}
						/>
						{totalAmount} {tokenSymbols[currentInvoice.token]}
					</div>
				</section>
			</div>
			{coinPrices[tokenCoinPrices[currentInvoice.token]].usd || currentInvoice.token_price ? (
				<div className="text-right p-r p-l p-t-quarter p-b">
					<ExtraSmallParagraph>
						{isFiatCurrencyToken(currentInvoice.token)
							? (
								<>
									{currentInvoice.token_price
										? ''
										: <>&#8773;</>}
									{parseFloat(
										(totalAmount / (currentInvoice.token_price
												? currentInvoice.token_price
												: coinPrices[tokenCoinPrices[currentInvoice.token]].usd)
										).toFixed(5))}
									&nbsp;
									{TokenSymbols.NEAR}
								</>
							)
							: (
								<>
									{(coinPrices[tokenCoinPrices[currentInvoice.token]].usd * totalAmount).toFixed(2)}
									&nbsp;
									$
								</>
							)}
					</ExtraSmallParagraph>
				</div>
			) : null}
		</>
	)
}

export default InvoiceTable
