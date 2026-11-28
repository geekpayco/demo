import CompanyInformationRequired from 'components/CompanyInformationRequired'
import { CHECKOUT_PAGE_INVOICE_IDS } from 'constants/localStorageKeys'
import paths from 'navigation/paths'
import React, { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router'

import buttonSettings from 'constants/buttonSettings'
import { selectUser } from 'redux/user/selectors'

import { Button, Modal } from 'share'

const { PRIMARY, SMALL_H, MARGIN_LEFT, CONTAINED } = buttonSettings

interface IPayButtonRequired {
	children: React.ReactNode
	invoiceIds: string[]
}

interface IPayButtonOptional {
	buttonStyle?: string
	variant?: 'text' | 'contained' | 'outlined'
}

interface IPayButton extends IPayButtonRequired, IPayButtonOptional {}

const PayButton: React.FC<IPayButton> = ({
	children,
	invoiceIds,
	buttonStyle = `${PRIMARY} ${SMALL_H} ${MARGIN_LEFT}`,
	variant = CONTAINED,
}) => {
	const navigate = useNavigate()

	const [isModalOpened, setIsModalOpened] = useState(false)

	const { user } = useSelector(selectUser)

	const onClick = () => {
		if (!user.team?.name) {
			setIsModalOpened(true)

			return
		}

		localStorage.setItem(CHECKOUT_PAGE_INVOICE_IDS, JSON.stringify(invoiceIds))

		navigate(paths.checkout)
	}

	const closeModal = () => setIsModalOpened(false)

	return (
		<>
			<Button
				type="submit"
				buttonStyle={buttonStyle}
				variant={variant}
				onClick={onClick}
				disabled={invoiceIds.length === 0}
			>
				{children}
			</Button>
			<Modal
				isOpen={isModalOpened}
				onClose={closeModal}
				component={<CompanyInformationRequired onClose={closeModal} />}
			/>
		</>
	)
}

export default React.memo(PayButton)
