import React from 'react'

export interface IInvoiceRow {
	id: string
	label: string
	// Absent before a quote is committed - the status column only exists once there is a
	// deposit to track.
	status?: string
}

// One line per invoice the deposit settles, shared by the choose and deposit steps.
const InvoiceRows: React.FC<{ rows: IInvoiceRow[]; className?: string }> = ({
	rows,
	className = '',
}) => (
	<ul className={`intents-pay__invoices ${className}`}>
		{rows.map((row) => (
			<li key={row.id} className="text-small">
				<span>{row.label}</span>
				{row.status !== undefined ? (
					<b>{row.status === 'paid' ? 'Paid' : 'Waiting'}</b>
				) : null}
			</li>
		))}
	</ul>
)

export default InvoiceRows
