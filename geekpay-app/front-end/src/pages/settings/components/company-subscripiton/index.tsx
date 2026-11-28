import { CheckCircle } from '@mui/icons-material'
import buttonStyles from 'constants/buttonSettings'
import React from 'react'
import { useSelector } from 'react-redux'

import { selectUser } from 'redux/user/selectors'
import { SubscriptionEnumType } from 'redux/user/types'
import { useNavigate } from 'react-router'
import paths from 'navigation/paths'
import { useUpdateEffect } from 'react-use'

import { Button, H2, H4 } from 'share'
import { getFullUserTitle } from 'utils/userUtils'

import './index.scss'

import soloIcon from 'assets/solo.svg'
import teamIcon from 'assets/team.svg'
import escrowIcon from 'assets/escrow.svg'

const { PRIMARY, MEDIUM_H, CONTAINED } = buttonStyles

const CURRENT_TRIAL_PLAN = 'Current plan'
const CONTACT_US = 'Contact Us'

const planIncluded = {
	solo: ['Wallet Management', 'Money Transfers', 'Contractor Management', 'Reports and Analytics', 'Human Support'],
	team: ['Everything in Solo', 'Collaborate with your Team', 'Payment Approval Flow', 'Team onboarding per request', 'Human Support'],
	escrow: ['Everything in Team', 'Self Owned Escrow Contract', 'Escrow Flows Management', 'Security training per request', 'Human Support'],
}

const CompanySubscription = () => {
	const navigate = useNavigate()

	const { user, isSetUserTeamSubscriptionLoading } = useSelector(selectUser)

	const changeSubscription = (subscription: SubscriptionEnumType) => {
		const mailtoLink = `mailto:support@geekpay.co?subject=Switch from trial to ${subscription} subscription for ${getFullUserTitle(user)}`

		window.open(mailtoLink)
	}

	useUpdateEffect(() => {
		navigate(paths.profile)
	}, [user.role])

	return (
		<div className="subscriptions">
			<div className="flex justify-center subscription-items m-t-half">
				<div className="flex flex-column width-third subscription-item padding">
					<div className='subscription-item-header flex flex-wrap align-items-center'>
						<div className='subscription-item-img'>
							<img src={soloIcon} alt="solo subscription plan icon" />
						</div>
						<div className="flex flex-column">
							<div className="subscription-subtitle text-dark-grey">GeekPay</div>
							<H2 className="subscription-title">Solo</H2>
						</div>
						<small className="subscription-subheader text-dark-grey text-normal">
							Manage payouts yourself
						</small>
					</div>

					<div className="subscription-price">
						&#36;50<span className="price-subtitle text-dark-grey">/monthly</span>
					</div>

					<H4 className="m-b-half text-bold">
						What’s included
					</H4>

					<ul className="plan-list">
						{
							planIncluded.solo.map((text) => (
								<li key={text} className="flex align-items-center m-b-half">
									<CheckCircle classes={{
										root: 'check-circle-icon m-r-half',
									}} color="primary" />
									<H4>
										{text}
									</H4>
								</li>
							))
						}
					</ul>

					<Button
						type="button"
						variant={CONTAINED}
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						onClick={() => changeSubscription(SubscriptionEnumType.SOLO)}
						disabled={isSetUserTeamSubscriptionLoading || user.team?.subscription === SubscriptionEnumType.SOLO}
					>
						{user.team?.subscription === SubscriptionEnumType.SOLO
							? CURRENT_TRIAL_PLAN
							: CONTACT_US
						}
					</Button>
				</div>
				<div className="flex flex-column width-third subscription-item padding m-l-half m-r-half popular">
					<div className='subscription-item-header flex flex-wrap align-items-center'>
						<div className='subscription-item-img'>
							<img src={teamIcon} alt="team subscription plan icon" />
						</div>
						<div className="flex flex-column">
							<div className="subscription-subtitle text-dark-grey">GeekPay</div>
							<H2 className="subscription-title">Team</H2>
						</div>
						<small className="subscription-subheader text-dark-grey text-normal">
							Manage payouts with a team
						</small>
					</div>

					<div className="subscription-price">
						&#36;<span className="old-price">99</span>50<span className="price-subtitle text-dark-grey">/monthly</span>
					</div>

					<H4 className="m-b-half text-bold">
						What’s included
					</H4>

					<ul className="plan-list">
						{
							planIncluded.team.map((text) => (
								<li key={text} className="flex align-items-center m-b-half">
									<CheckCircle classes={{
										root: 'check-circle-icon m-r-half',
									}} color="primary" />
									<H4>
										{text}
									</H4>
								</li>
							))
						}
					</ul>

					<Button
						type="button"
						variant={CONTAINED}
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						onClick={() => changeSubscription(SubscriptionEnumType.TEAM)}
						disabled={isSetUserTeamSubscriptionLoading || user.team?.subscription === SubscriptionEnumType.TEAM}
					>
						{user.team?.subscription === SubscriptionEnumType.TEAM
							? CURRENT_TRIAL_PLAN
							: CONTACT_US
						}
					</Button>

				</div>

				<div className="flex flex-column width-third subscription-item padding">
					<div className='subscription-item-header flex flex-wrap align-items-center'>
						<div className='subscription-item-img'>
							<img src={escrowIcon} alt="escrow subscription plan icon" />
						</div>
						<div className="flex flex-column">
							<div className="subscription-subtitle text-dark-grey">GeekPay</div>
							<H2 className="subscription-title">Escrow</H2>
						</div>
						<small className="subscription-subheader text-dark-grey text-normal">
							Your own escrow smart contract
						</small>
					</div>

					<div className="subscription-price">
						&#36;399<span className="price-subtitle text-dark-grey">/monthly</span>
					</div>

					<H4 className="m-b-half text-bold">
						What’s included
					</H4>

					<ul className="plan-list">
						{
							planIncluded.escrow.map((text) => (
								<li key={text} className="flex align-items-center m-b-half">
									<CheckCircle classes={{
										root: 'check-circle-icon m-r-half',
									}} color="primary" />
									<H4>
										{text}
									</H4>
								</li>
							))
						}
					</ul>

					<Button
						type="button"
						variant={CONTAINED}
						buttonStyle={`${PRIMARY} ${MEDIUM_H}`}
						onClick={() => changeSubscription(SubscriptionEnumType.ESCROW)}
						disabled={isSetUserTeamSubscriptionLoading || user.team?.subscription === SubscriptionEnumType.ESCROW}
					>
						{user.team?.subscription === SubscriptionEnumType.ESCROW
							? CURRENT_TRIAL_PLAN
							: CONTACT_US
						}
					</Button>

				</div>
			</div>

			<div className="flex justify-center">
				<div className="grey-box padding-16 m-t text-center width-full">
					<H4>
						You can contact support anytime using <a href="mailto:support@geekpay.co" className="text-bold h4">support@geekpay.co</a>
					</H4>
				</div>
			</div>
		</div>
	)
}


export default CompanySubscription
