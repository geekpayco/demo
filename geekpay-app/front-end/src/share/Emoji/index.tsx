import React from 'react'
import './index.scss'

interface EmojiRequired {
	children: React.ReactNode
}

interface EmojiOptional {
	className?: string
}

interface IEmojiProps extends EmojiRequired, EmojiOptional {}

const Emoji: React.FC<IEmojiProps> = ({ className = '', children }) => (
	<span className={`emoji-symbol ${className}`}>{children}</span>
)

export default Emoji
