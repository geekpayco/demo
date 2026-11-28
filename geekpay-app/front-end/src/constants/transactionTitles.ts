export type ITransactionTitles = Array<{ title: string; key: string }>

export const TRANSACTION_TITLES_FROM = [
	{ title: 'Amount', key: 'amount' },
	{ title: 'From', key: 'from' },
	{ title: 'Date & Time', key: 'dateTime' },
	{ title: 'Confirmations', key: 'confirmations' },
]

export const TRANSACTION_TITLES_TO = [
	{ title: 'Amount', key: 'amount' },
	{ title: 'To', key: 'to' },
	{ title: 'Date & Time', key: 'dateTime' },
	{ title: 'Confirmations', key: 'confirmations' },
]
