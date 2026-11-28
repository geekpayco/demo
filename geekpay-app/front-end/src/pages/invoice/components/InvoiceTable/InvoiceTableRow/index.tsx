import React, { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { WalletAccountBalanceToken } from 'redux/walletAccount/types'
import { Input } from 'share'

import { InputBaseComponentProps } from '@mui/material'

import './index.scss'
import { tokenSymbols } from 'utils/invoiceUtils'

interface IInvoiceTableRowFormData {
	id: number
	name: 'description' | 'qty' | 'unitPrice'
	type: string
	defaultValue: string | number
	pattern: RegExp | null
	inputProps: InputBaseComponentProps
}

export interface IInvoiceTableRowData {
	description: string
	qty: string
	unitPrice: string
	amount: number
}

const invoiceTableRowConstants: IInvoiceTableRowFormData[] = [
	{
		id: 0,
		name: 'description',
		type: 'text',
		defaultValue: '',
		pattern: null,
		inputProps: {
			autoFocus: true,
		},
	},
	{
		id: 1,
		name: 'qty',
		type: 'text',
		defaultValue: '1',
		pattern: /^(0|([1-9]+[0-9]*))$/g,
		inputProps: {
			title: 'Quantity number',
			inputMode: 'numeric',
		},
	},
	{
		id: 2,
		name: 'unitPrice',
		type: 'text',
		defaultValue: '0',
		pattern: /^(-?0?|(-?[1-9]+[0-9]*(\.\d{0,2})?)|(-?0\.\d{0,2}))$/g,
		inputProps: {
			title: 'Price decimal',
			inputMode: 'decimal',
		},
	},
]

interface IInvoiceTableRow {
	rowId: number
	token: WalletAccountBalanceToken
	setInvoiceTableData: (
		rowId: number,
		invoiceTableRow: IInvoiceTableRowData
	) => void
	onChangeRowAmount: (rowId: number, rowAmount: number) => void
	defaultRowData: IInvoiceTableRowData
	onUnitPriceKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
}

const InvoiceTableRow: React.FC<IInvoiceTableRow> = ({
	rowId,
	token,
	setInvoiceTableData,
	onChangeRowAmount,
	defaultRowData,
	onUnitPriceKeyDown,
}) => {
	const { watch, control } = useForm({
		mode: 'onChange',
		defaultValues: defaultRowData,
	})

	const [amount, setAmount] = useState(defaultRowData.amount)

	const qty = watch('qty')
	const unitPrice = watch('unitPrice')
	const description = watch('description')

	useEffect(() => {
		const rowAmount =
			parseFloat((parseFloat(qty) * parseFloat(unitPrice)).toFixed(2)) || 0

		onChangeRowAmount(rowId, rowAmount)

		setInvoiceTableData(rowId, {
			description,
			qty,
			unitPrice,
			amount: rowAmount,
		})

		setAmount(rowAmount)
	}, [qty, unitPrice, description])

	return (
		<>
			{invoiceTableRowConstants.map(
				({ id, name, type, defaultValue, pattern, inputProps }) => (
					<td key={id}>
						<Controller
							name={name}
							control={control}
							render={({ field: { onChange, onBlur, value } }) => {
								const isCustomUnderLine = value !== defaultValue

								return (
									<Input
										type={type}
										value={value as string}
										className={`invoice-${name}-field invoice-joyride-target`}
										onChange={onChange}
										onBlur={onBlur}
										isCustomUnderLine={isCustomUnderLine}
										pattern={pattern}
										inputProps={inputProps}
										onKeyDown={
											name === 'unitPrice' ? onUnitPriceKeyDown : () => {}
										}
									/>
								)
							}}
						/>
					</td>
				)
			)}
			<td>
				{amount} {tokenSymbols[token]}
			</td>
		</>
	)
}

export default React.memo(InvoiceTableRow)
