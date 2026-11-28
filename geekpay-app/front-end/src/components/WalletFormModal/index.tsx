import TronProtocolWallet from 'components/Wallet/components/TronProtocolWallet'
import MetaMaskProtocolWallet
	from 'components/Wallet/components/MetaMaskProtocolWallet'
import NearProtocolWallet from 'components/Wallet/components/NearProtocolWallet'
import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ProtocolEnumType } from 'redux/invoice/types'
import { USER_PROTOCOL } from 'constants/localStorageKeys'

import { selectUser } from 'redux/user/selectors'

import { Button, ExtraSmallParagraph, Modal, ToggleGroupButton } from 'share'

import { blockchainListLong, ERC20Protocols } from 'utils/wallets'

import { Clear } from '@mui/icons-material'
import { IconButton } from '@mui/material'
import buttonSettings from 'constants/buttonSettings'
import { selectWalletAccount } from 'redux/walletAccount/selectors'
import { getUserWalletsRequest, setWalletModalOpened } from 'redux/user/reducer'
import { resetWalletAccount } from 'redux/walletAccount/reducer'
import H2 from 'share/H2'
import { Link } from 'react-router-dom'
import paths from 'navigation/paths'

import './index.scss'


const { SECONDARY, PRIMARY, MEDIUM_H, CONTAINED } =
	buttonSettings

const WalletFormModal: React.FC = () => {
	const dispatch = useDispatch()

	const {
		isSetUserAccountLoading,
		isWalletModalModalOpened,
	} = useSelector(selectUser)
	const { walletAccount, walletProtocol } = useSelector(selectWalletAccount)

	const [showInitialStep, setShowInitialStep] = useState(true)
	const [showWalletAlreadyConnected, setShowWalletAlreadyConnected] = useState(false)
	const [protocol, setProtocol] = useState<ProtocolEnumType>(
		ProtocolEnumType.NOT_DEFINED,
	)

	const handleWalletModalState = (isOpened: boolean) => {
		dispatch(
			setWalletModalOpened({ isOpened }),
		)
	}

	const closeModal = () => {
		handleWalletModalState(false)

		setShowInitialStep(true)
		setShowWalletAlreadyConnected(false)
		setProtocol(ProtocolEnumType.NOT_DEFINED)

		dispatch(
			getUserWalletsRequest(),
		)
	}

	const onChange = (event: React.MouseEvent<HTMLElement>, value: string) => {
		if (value && Object.values(ProtocolEnumType).includes(value as ProtocolEnumType)) {
			setProtocol(value as ProtocolEnumType)

			setShowWalletAlreadyConnected(false)
		}
	}

	const connectingWalletLoader = (
		<div>
			<div className="success-dialog__icon__wrapper">
				<div className="article-loader"/>
			</div>
			<div className="text-center">
				<H2>Connecting wallet</H2>
			</div>
		</div>
	)

	useEffect(() => {
		if (!showInitialStep) {
			if (protocol === walletProtocol) {
				if (walletAccount) {
					setShowWalletAlreadyConnected(true)

					localStorage.setItem(USER_PROTOCOL, protocol)
				}
			} else {
				dispatch(
					resetWalletAccount()
				)
			}
		}
	}, [showInitialStep, walletProtocol, walletAccount])

	return (
		<Modal
			isOpen={isWalletModalModalOpened}
			onClose={closeModal}
			component={
				<div className="add-wallet-modal">
					<div className="modal-wallet-container">
						<IconButton
							onClick={closeModal}
							className="close"
						>
							<Clear fontSize="large"/>
						</IconButton>

						<div className="flex width-full justify-center p-b">
							{isSetUserAccountLoading
								? connectingWalletLoader
								: showInitialStep
									? (
										<div>
											<ToggleGroupButton
												label="Select protocol"
												className="h2 m-b text-center"
												value={protocol}
												onChange={onChange}
												groupList={blockchainListLong}
												orientation="vertical"
											/>
										</div>
									) : showWalletAlreadyConnected ? (
										<div>
											<div className="success-dialog__icon__wrapper">
										<span
											className="success-dialog__icon-background-small"/>
												<span className="success-dialog__icon-background-big"/>
											</div>
											<div className="text-center">
												<H2>Wallet connected</H2>
												<ExtraSmallParagraph
													className="success-dialog__note m-t-half">
													You can manage <Link onClick={closeModal}
																							 to={paths.wallets}
																							 className="text-underline text-small">connected
													wallets</Link> at any time
												</ExtraSmallParagraph>
											</div>
										</div>
									) : (
										<div className="modal-wallet-container">
											<H2 className="text-center">Wallet connection</H2>

											<div className="m-t">
												{protocol === ProtocolEnumType.NEAR ? (
													<NearProtocolWallet/>
												) : null}
												{ERC20Protocols.includes(protocol) ? (
													<MetaMaskProtocolWallet protocol={protocol}/>
												) : null}
												{protocol === ProtocolEnumType.TRON ? (
													<TronProtocolWallet/>
												) : null}
											</div>
										</div>
									)}
						</div>

						<div className="form__buttons m-t justify-center">
							{showInitialStep ? (
								<Button
									type="button"
									buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
									variant={CONTAINED}
									onClick={() => {
										setShowInitialStep(false)
									}}
									disabled={protocol === ProtocolEnumType.NOT_DEFINED}
								>
									Continue
								</Button>
							) : (
								<Button
									type="button"
									buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
									variant={CONTAINED}
									onClick={() => {
										setShowInitialStep(true)
									}}
								>
									Add another protocol wallet
								</Button>
							)}
						</div>
					</div>
				</div>
			}
		/>
	)
}


export default WalletFormModal
