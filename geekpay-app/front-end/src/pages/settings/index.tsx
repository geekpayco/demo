import LinkUnderline from 'components/Header/LinkUnderline'
import paths from 'navigation/paths'
import React from 'react'
import { useSelector } from 'react-redux'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Link } from 'react-router-dom'
import { selectUser } from 'redux/user/selectors'
import { RoleEnumType } from 'redux/user/types'
import { Article } from 'share'
import {
	hasCurrentSubscriptionItem,
	SubscriptionItemEnumType,
} from 'utils/userUtils'
import { Error } from '@mui/icons-material'

import CompanyProfile from './components/company-profile'
import Profile from './components/profile'
import CompanyMembers from './components/company-members'
import CompanySubscription from './components/company-subscripiton'
import WalletManagement from './components/wallet-management';
import WalletDetails from './components/wallet-management/wallet-details'

import './index.scss'

const isSettingsPage = (
	pathname: string,
	page: string | undefined
) => {
	if (page) {
		if ([
			paths.profile,
			paths.companyProfile,
			paths.companySubscription,
			paths.wallets,
		].includes(pathname)) {
			return true
		}
	}

	return false
}

const Settings: React.FC = () => {
	const navigate = useNavigate()

	const { user } = useSelector(selectUser)
	const { page, id } = useParams()
	const { pathname } = useLocation()

	const isSubSettingsPath = Boolean(id)

	if (isSubSettingsPath) {
		const isWalletDetailsPath = paths.wallet.replace(':id', id ?? '') === pathname

		if (isWalletDetailsPath) {
			return (
				<WalletDetails />
			)
		}
	}

	if (!isSettingsPage(pathname, page)) {
		navigate(paths.notFound)
	}

	const profileLink = {
		to: paths.profile,
		title: 'Your settings',
	}

	const walletLink = {
		to: paths.wallets,
		title: 'Wallet',
	}

	const companyLinks = [
		profileLink,
		{
			to: paths.companyProfile,
			title: 'Company settings',
		},
		{
			to: paths.companySubscription,
			title: 'Pricing plan',
		},
		walletLink
	]

	const listLinks =
		user.role === RoleEnumType.COMPANY
			? companyLinks
			: [ profileLink, walletLink ]

	return (
		<Article>
			<nav className="article__header">
				<ul className="nav__list">
					{listLinks.map(({ to, title }) => (
						<Link key={title} to={to}>
							<li
								key={title}
								className={`nav__link h2 m-r ${
									pathname.includes(to) ? 'active' : ''
								}`}
							>
								{title}
								{user.role === RoleEnumType.COMPANY
									&& paths.companyProfile === to
									&& !user.team?.name ? (
									<Error className="company-not-filled"/>
								) : null}
								{pathname.includes(to) && <LinkUnderline />}
							</li>
						</Link>
					))}
				</ul>
			</nav>
			{pathname === paths.profile ? <Profile /> : null}
			{pathname === paths.companyProfile ? (
				<>
					<CompanyProfile />
					{hasCurrentSubscriptionItem(user, SubscriptionItemEnumType.MEMBERS)
						? <CompanyMembers />
						: null
					}
				</>
			) : null}
			{pathname === paths.companySubscription ? <CompanySubscription /> : null}
			{pathname === paths.wallets ? <WalletManagement /> : null}
		</Article>
	)
}

export default Settings
