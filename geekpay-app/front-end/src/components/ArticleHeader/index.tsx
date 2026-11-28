import React from 'react'

import './index.scss'

interface IArticleHeaderProps {
	className?: string
	classNameH2?: string
	customFilter?: React.ReactNode
	children?: React.ReactNode
}

const ArticleHeader: React.FC<IArticleHeaderProps> = ({
	children,
	customFilter,
	className = '',
	classNameH2 = 'h2 flex-1',
}) => (
	<div
		className={`article__header flex width-full space-between align-items-center ${className}`}
	>
		{children ? (
			<div className={`text-left ${classNameH2} flex align-items-center`}>
				{children}
			</div>
		) : null}
		{customFilter}
	</div>
)

export default ArticleHeader
