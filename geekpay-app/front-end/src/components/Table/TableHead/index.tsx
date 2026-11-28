import React from 'react'

import './index.scss'

interface ITableHead {
	children: React.ReactNode
	variant: string
}

const TableHead: React.FC<ITableHead> = ({ children, variant }) => (
	<thead className="thead">
		<tr className={`table__head ${variant}`}>{children}</tr>
	</thead>
)

export default TableHead
