import { ArrowBack, Clear } from '@mui/icons-material'
import { IconButton } from '@mui/material'
import ArticleHeader from 'components/ArticleHeader'
import Table from 'components/Table'

import { CHECKOUT_PAGE_INVOICE_IDS, PAY_DATA } from 'constants/localStorageKeys'
import paths from 'navigation/paths'
import { IPayProps, IPayPropsStorage } from 'pages/pay'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Navigate, useNavigate } from 'react-router'

import { getInvoicesForCheckoutRequest } from 'redux/checkout/reducer'
import { selectCheckoutData } from 'redux/checkout/selectors'
import { onOpenNotification } from 'redux/notification/reducer'
import { setIsRequestSuccessStatus } from 'redux/pay/reducer'
import { RoleEnumType } from 'redux/user/types'

import { Article, Avatar, Button, ButtonIconOptional } from 'share'
import {
	getCustomerRecipientTitleAvatar, getProtocolByToken,
	tokenSymbols,
} from 'utils/invoiceUtils'
import buttonSettings from 'constants/buttonSettings'
import InvoiceId from 'pages/invoice/components/InvoiceId'
import { protocolIcons } from 'utils/wallets'

import { updateInvoicesReadyToPayReset } from 'redux/invoice/reducer'
import { IInvoice } from 'redux/invoice/types'

import './index.scss'

const { PRIMARY, MEDIUM_W, MEDIUM_H, TEXT, CONTAINED, MARGIN_LEFT } =
	buttonSettings

const checkoutTableHeadList = [
	{ id: 0, title: 'Created' },
	{ id: 1, title: 'Contractor' },
	{ id: 2, title: 'Id' },
	{ id: 3, title: '' },
	{ id: 4, title: 'Amount' },
	{ id: 5, title: '' },
]

const Checkout = () => {
	const navigate = useNavigate()
	const dispatch = useDispatch()

	const invoiceIdsLocalStorage = localStorage.getItem(CHECKOUT_PAGE_INVOICE_IDS)

	if (!invoiceIdsLocalStorage) return <Navigate to={paths.invoices} />

	const {
		checkoutInvoices,
		checkoutContract,
		checkoutContractFeePercent,
		isLoading,
	} = useSelector(selectCheckoutData)

	const [invoices, setInvoices] = useState<IInvoice[]>([])

	const createPayProps = (): IPayProps[] =>
		invoices.map((invoice) => ({
			receiver_id: invoice.receiver?.id as string,
			receiver_account_id: invoice.receiver_account_id as string,
			amount: invoice.total_amount?.toString() as string,
			created_on_blockchain: invoice.created_on_blockchain as boolean,
			token: invoice.token,
			idInvoice: invoice.id as string,
		}))

	const onProceedToPayment = () => {
		if (!checkoutContract) return

		const [{ token }] = invoices
		const payPropsStorage: IPayPropsStorage = {
			payProps: createPayProps(),
			contractAddress: checkoutContract,
			contractFeePercent: checkoutContractFeePercent,
			token,
		}

		localStorage.setItem(
			PAY_DATA,
			JSON.stringify(payPropsStorage)
		)

		dispatch(
			updateInvoicesReadyToPayReset()
		)

		navigate(paths.pay)
	}

	const onGoBack = () => {
		navigate(paths.invoices)
	}

	const onDeleteUser = (id: string) => {
		setInvoices((prevInvoices) => {
			const filteredInvoices = prevInvoices.filter(
				(invoice) => invoice.id !== id
			)

			if (!filteredInvoices.length) navigate(paths.invoices)

			return filteredInvoices
		})
	}

	useEffect(() => {
		if (!isLoading && checkoutInvoices.length && checkoutContract) {
			const [{ token }] = checkoutInvoices
			const commonInvoices = checkoutInvoices.filter(
				(invoice) => invoice.token === token && invoice.status === 'readyToPay'
			)

			const ignoredInvoicesCount =
				checkoutInvoices.length - commonInvoices.length

			if (ignoredInvoicesCount) {
				dispatch(
					onOpenNotification({
						notificationType: 'info',
						message: `${ignoredInvoicesCount} payment request${
							ignoredInvoicesCount > 1 ? 's' : ''
						} was ignored. Only awaiting payment requests of the same currency can be paid`,
					})
				)
			}

			if (!commonInvoices.length) navigate(paths.invoices)

			setInvoices(commonInvoices)
		}
	}, [checkoutInvoices, checkoutContract])

	useEffect(() => {
		if (invoiceIdsLocalStorage) {
			const invoiceIds: string[] = JSON.parse(invoiceIdsLocalStorage)

			dispatch(getInvoicesForCheckoutRequest(invoiceIds))
		} else {
			navigate(paths.invoices)
		}
	}, [invoiceIdsLocalStorage])

	useEffect(() => {
		dispatch(setIsRequestSuccessStatus())

		return () => {
			localStorage.removeItem(CHECKOUT_PAGE_INVOICE_IDS)
		}
	}, [])

	return (
		<Article className="checkout">
			<ArticleHeader className="m-b-half">
				<IconButton
					onClick={onGoBack}
					classes={{ root: 'article__header__back' }}
				>
					<ArrowBack className="article__header__back-arrow" />
				</IconButton>
				Checkout
			</ArticleHeader>

			<Table variant="checkout-table" tableHeadList={checkoutTableHeadList}>
				<>
					{invoices.map((invoice) => {
						const { title, avatar } = getCustomerRecipientTitleAvatar(
							invoice.receiver,
							invoice.team,
							RoleEnumType.CONTRACTOR
						)

						return (
							<tr className="table__row" key={invoice.id}>
								<td>
									{
										invoice.created_at
											? new Date(Date.parse(invoice.created_at)).toLocaleDateString(
												undefined,
												{
													day: 'numeric',
													month: 'short',
												},
											)
											: ''
									}
								</td>
								<td>
									<div className="flex align-items-center m-r-quarter">
										<Avatar name={title} avatar={avatar}/>
										<span className="text-semi-bold m-l-quarter">{title}</span>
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
									<div className="flex m-l-quarter m-r-quarter justify-end">
										<img
											className="aspect-ratio-1"
											src={protocolIcons[getProtocolByToken(invoice.token)]}
											alt="Protocol icon"
											height={18}
										/>
									</div>
								</td>
								<td className="width-1">
									<div className="m-r-quarter">
										{invoice.total_amount}
										&nbsp;{tokenSymbols[invoice.token]}
									</div>
								</td>
								<td className="width-1">
									<div>
										<ButtonIconOptional
											onClick={() => onDeleteUser(invoice.id)}
											Icon={Clear}
											tooltipTitle="Delete"
										/>
									</div>
								</td>
							</tr>
						)
					})}
				</>
			</Table>

			<div className="grey-box flex align-items-center justify-end padding margin">
				<div>
					<p className="text-normal text-right">Total amount</p>
					<p className="flex h1 align-items-center justify-end">
						{!!invoices[0] && (
							<img
								className="m-r-quarter"
								src={protocolIcons[getProtocolByToken(invoices[0].token)]}
								alt="Protocol icon"
								height={24}
							/>
						)}
						{parseFloat(invoices.reduce((total, invoice) => {
							total += +invoice.total_amount

							return total
						}, 0).toFixed(5))}
						{!!invoices[0] && (
							<span className="h2 text-semi-bold">&nbsp;{tokenSymbols[invoices[0].token]}</span>
						)}
					</p>
				</div>
			</div>

			<div className="form__buttons">
				<Button
					type="button"
					buttonStyle={`${MEDIUM_W} ${MEDIUM_H}`}
					variant={TEXT}
					onClick={onGoBack}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
					variant={CONTAINED}
					onClick={onProceedToPayment}
					disabled={!invoices.length}
				>
					Proceed to payment
				</Button>
			</div>
			{isLoading ? <span className="loader" /> : null}
		</Article>
	)
}

export default Checkout
