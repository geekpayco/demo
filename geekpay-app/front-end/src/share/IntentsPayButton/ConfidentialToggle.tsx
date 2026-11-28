import React from 'react'

// Shared by the pay and payout choose steps; only the noun differs per flow, like the
// withdraw step's intro/commitLabel copy.
const ConfidentialToggle: React.FC<{
	checked: boolean
	noun: 'payment' | 'payout'
	onChange: (value: boolean) => void
}> = ({ checked, noun, onChange }) => (
	<label className="text-small text-grey m-t-half flex align-items-start">
		<input
			type="checkbox"
			checked={checked}
			onChange={(e) => onChange(e.target.checked)}
			className="m-r-quarter"
		/>
		<span>
			Confidential {noun} - the swap settles on NEAR&apos;s private execution layer,
			hiding the route and amounts mid-swap.
		</span>
	</label>
)

export default ConfidentialToggle
