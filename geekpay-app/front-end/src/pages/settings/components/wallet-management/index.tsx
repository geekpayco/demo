import { DownloadRounded, ImportExportRounded, UploadRounded } from '@mui/icons-material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import FileCopyOutlinedIcon from '@mui/icons-material/FileCopyOutlined';
import { IconButton, Tooltip } from '@mui/material';
import Table from 'components/Table';
import buttonStyles from 'constants/buttonSettings';
import paths from 'navigation/paths';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router';
import { onOpenNotification } from 'redux/notification/reducer';
import {
	getUserWalletsRequest,
	setWalletModalOpened,
} from 'redux/user/reducer'
import { selectUser } from 'redux/user/selectors';
import { IUserWallet, WalletTransactionRoleEnumType } from 'redux/user/types';
import { selectActiveWallet } from 'redux/wallet/selectors';
import { Button, ButtonIconOptional } from 'share';
import WalletsActionMenu from 'share/WalletsActionMenu';
import {
	getShortNetworkTitle,
	getTruncatedHash,
	getWalletIcon,
} from 'utils/wallets'

import './index.scss'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonStyles

const WalletManagement: React.FC = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const { isUserWalletsLoading, userWallets } = useSelector(selectUser)
	const { isWalletUpdatedByActions } = useSelector(selectActiveWallet)
	const [wallets, setWallets] = useState<IUserWallet[]>([])

	useEffect(() => {
		dispatch(getUserWalletsRequest())
	}, [])

	useEffect(() => {
		if (isWalletUpdatedByActions) {
			dispatch(getUserWalletsRequest())
		}
	}, [isWalletUpdatedByActions])

	useEffect(() => {
		if (userWallets) {
			setWallets(userWallets)
		}
	}, [userWallets]);

	const tableHeaders = [
		{ id: 0, title: '' },
		{ id: 1, title: 'Network' },
		{ id: 2, title: 'Type' },
		{ id: 3, title: 'Active' },
		{ id: 4, title: '' },
	]

	const openWalletModal = () => {
		dispatch(
			setWalletModalOpened({ isOpened: true })
		)
	}

	const stopPropagation = (event: React.MouseEvent<HTMLElement>) => {
		event.stopPropagation()
	}

	const onDetails = (event: React.MouseEvent<HTMLElement>, wallet: IUserWallet | undefined) => {
		if (
			!wallet?.id ||
			['input'].includes((event.target as HTMLElement).tagName.toLowerCase())
			|| (event.target as HTMLElement).classList.contains('MuiTooltip-tooltip')
		) {
			return
		}

		navigate(`${paths.wallet.replace(':id', wallet.id)}`)
	}

	const onCopy = (e: React.MouseEvent<HTMLElement>, text: string) => {
		e.stopPropagation();

		navigator.clipboard.writeText(text).finally()

		dispatch(
			onOpenNotification({
				message: 'Wallet name copied',
				notificationType: 'success',
			})
		)
	}

	return (
		<div className="padding">
			<div className="grey-box flex justify-end padding">
				<Button
					type="button"
					variant={CONTAINED}
					buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
					onClick={openWalletModal}
				>
					Add Wallet
				</Button>
			</div>
			<Table variant="users-table" tableHeadList={tableHeaders}>
				{isUserWalletsLoading ? (
					<tr>
						<td colSpan={42}>
							<span className="article-loader" />
						</td>
					</tr>
				) : wallets.length ? (
					wallets.map(wallet => (
						<tr
							className="table__row cursor-pointer"
							key={wallet.id}
							onClick={(event) => onDetails(event, wallet)}
						>
							<td>
								<div className="flex align-items-center">
									<Tooltip title={wallet.wallet} placement="top" arrow>
										<img
											src={getWalletIcon(wallet.wallet)}
											alt="wallet icon"
											height={20}
										/>
									</Tooltip>

									<div className="m-l-half">
										<ButtonIconOptional
											Icon={ArrowForwardIcon}
										>
													<span
														className="text-semi-bold text-ellipsis max-width-150">
														{wallet.name}
													</span>
										</ButtonIconOptional>
										<br />
										<div
											className="flex align-items-center"
											aria-hidden
											onClick={e => onCopy(e, wallet.accountId)}
										>
											<span
												className="text-small text-dark-grey">
												{wallet.accountId.length > 21 ? getTruncatedHash(wallet.accountId) : wallet.accountId}
											</span>
											<IconButton className="text-copy__copy-button">
												<FileCopyOutlinedIcon />
											</IconButton>
										</div>
									</div>
								</div>
							</td>
							<td>
								<div className="flex align-items-center">
									<span className="text-small p-r-quarter">
										{getShortNetworkTitle(wallet.protocol)}
									</span>
								</div>
							</td>
							<td>
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_SENDER ? (
									<div className="flex align-items-center text-small">
										Send&nbsp;<UploadRounded />
									</div>
								) : null}
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_RECEIVER ? (
									<div className="flex align-items-center text-small">
										Receive&nbsp;<DownloadRounded />
									</div>
								) : null}
								{wallet.type === WalletTransactionRoleEnumType.WALLET_TRANSACTION_ROLE_BOTH ? (
									<div className="flex align-items-center text-small">
										Send&nbsp;&amp;&nbsp;Receive&nbsp;<ImportExportRounded />
									</div>
								) : null}
							</td>
							<td>
								{wallet.active ? (
									<span className="text-success text-small">Yes</span>
								) : (
									<span className="text-small">No</span>
								)}
							</td>
							<td aria-hidden onClick={stopPropagation}>
								<WalletsActionMenu wallet={wallet} />
							</td>
						</tr>
					))
				) : (
					<tr>
						<td colSpan={42} className="padding">
							<div
								className="flex flex-column justify-center align-items-center">
								<h3 className="text-medium m-b-half">
									No wallets yet
								</h3>

								<Button
									type="button"
									variant={CONTAINED}
									buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
									onClick={openWalletModal}
								>
									Add Wallet
								</Button>
							</div>
						</td>
					</tr>
				)}
			</Table>
		</div>
	)
}

export default WalletManagement;
