import React from 'react'
import WalletFormModal from 'components/WalletFormModal'
import { Outlet, useLocation } from 'react-router'
import { ErrorBoundary } from 'react-error-boundary'
import { ErrorFallback } from 'share'

import Wallet from 'components/Wallet'
import InvoiceChangelog from 'pages/invoice/components/InvoiceChangelog'
import InvoiceAttachments
	from 'pages/invoice/components/InvoiceAttachments'

import { useSelector } from 'react-redux'
import { selectInvoice } from 'redux/invoice/selectors'

import paths from 'navigation/paths'

import './index.scss'

const RightBars = () => {
	const { pathname } = useLocation()

	const { currentInvoice } = useSelector(selectInvoice)

	const isInvoicePage =
		currentInvoice.id !== '' &&
		pathname === paths.invoice.replace(':invoiceId', currentInvoice.id)


	return (
		<>
			<div className="main-wrapper">
				<ErrorBoundary FallbackComponent={ErrorFallback}>
					<Outlet/>
				</ErrorBoundary>
			</div>
			<div className="right-bars m-b">
				<ErrorBoundary FallbackComponent={ErrorFallback}>
					<Wallet/>

					<WalletFormModal/>
				</ErrorBoundary>
				{isInvoicePage ? (
					<>
						<InvoiceAttachments/>
						<InvoiceChangelog/>
					</>
				) : null}
			</div>
		</>
	)
}

export default RightBars
