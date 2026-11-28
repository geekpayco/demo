import { useState } from 'react'

// The confidential toggle every intents flow shares. Flipping it calls onFlip so the caller
// can invalidate its preview (a different privacy level prices differently), and a checked
// toggle becomes the quote's confidentiality parameter in one place - the 'advanced'
// follow-up edits only this hook.
const useConfidentiality = (onFlip: () => void) => {
	const [confidential, setConfidential] = useState(false)

	const onConfidentialChange = (value: boolean) => {
		setConfidential(value)
		onFlip()
	}

	return {
		confidential,
		onConfidentialChange,
		confidentialityParams: confidential ? { confidentiality: 'basic' as const } : {},
	}
}

export default useConfidentiality
