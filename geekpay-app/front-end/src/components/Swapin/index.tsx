import React, { useState } from 'react';
import { Button, Modal } from 'share';
import { Clear } from '@mui/icons-material';
import { IconButton } from '@mui/material';
import buttonSettings from 'constants/buttonSettings';
import {
	getCryptoCurrencyCodeForSwapin, getCryptoPrettyCurrencyCodeForSwapin,
	getProtocolTitleForSwapin,
} from 'utils/wallets'
import app_config from 'config/app_config'

import './index.scss';

interface SwapinWidgetModalProps {
	userWalletAddress: string;
	userEmail: string;
	protocol: string;
	operation: 'BUY' | 'SELL';
}

const { PRIMARY, MEDIUM_H, CONTAINED } =
	buttonSettings

const SwapinWidgetModal: React.FC<SwapinWidgetModalProps> = ({
	userWalletAddress,
	userEmail,
	protocol,
	operation
}) => {
	const [isModalOpen, setIsModalOpen] = useState(false);

	const swapinSrc = `https://${app_config.env.REACT_APP_SWAPIN_API_HOST}/?apiKey=${app_config.env.REACT_APP_SWAPIN_API_KEY}&defaultService=${operation}&defaultNetwork=${getProtocolTitleForSwapin(protocol)}&defaultCryptoCurrencyCode=${getCryptoCurrencyCodeForSwapin(protocol)}&defaultWalletAddress=${userWalletAddress}&email=${userEmail}&redirectURL=${location.href}`;

	const handleOpenModal = () => setIsModalOpen(true);
	const handleCloseModal = () => setIsModalOpen(false);

	return (
		<>
			<Button
				type="button"
				buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
				variant={CONTAINED}
				onClick={handleOpenModal}
			>
				Exchange Crypto to Fiat
			</Button>

			<Modal
				isOpen={isModalOpen}
				onClose={handleCloseModal}
				component={
					<div style={{
						width: 400,
					}}>
						<p className="h2 text-center">
							Exchange Crypto
						</p>
						<IconButton onClick={handleCloseModal}
												className="modal-close-button">
							<Clear fontSize="large" />
						</IconButton>
						<iframe
							src={swapinSrc}
							style={{
								width: '100%',
								height: '620px',
								border: 'none'
							}}
							title="Swapin Widget"
						/>
					</div>
				}
			/>
		</>
	);
};

export default SwapinWidgetModal;
