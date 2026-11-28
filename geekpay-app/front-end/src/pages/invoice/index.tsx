import {
	AccessTime,
	ArrowBack, Cancel, CheckCircle,
	Clear, Feedback, Wallet,
} from '@mui/icons-material'
import {
	Autocomplete,
	AutocompleteChangeDetails,
	AutocompleteChangeReason,
	Chip,
	CircularProgress, createFilterOptions,
	IconButton,
	TextField, Tooltip,
} from '@mui/material'
import match from 'autosuggest-highlight/match'

import parse from 'autosuggest-highlight/parse'
import ArticleHeader from 'components/ArticleHeader'
import Void from 'components/Wallet/components/Void'

import Withdraw from 'components/Wallet/components/Withdraw'
import app_config from 'config/app_config'

import buttonSettings from 'constants/buttonSettings'
import paths from 'navigation/paths'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useUpdateEffect } from 'react-use'

import {
	getInvoiceChangelogsRequest,
	getInvoiceRequest, getInvoiceReviewsRequest,
	setInvoiceComment, setInvoiceCustomId,
	setResetInvoiceData,
	updateInvoiceRequest,
} from 'redux/invoice/reducer'

import { selectInvoice } from 'redux/invoice/selectors'
import {
	createTagRequest,
	deleteTagRequest,
	resetTag,
	updateTagRequest,
} from 'redux/tag/reducer'
import { selectTag } from 'redux/tag/selectors'
import { ITag } from 'redux/tag/types'
import { selectUser } from 'redux/user/selectors'
import { RoleEnumType, TeamRoleEnumType } from 'redux/user/types'
import apiMiddleware from 'services/api_middleware'

import {
	Article,
	Button,
	CloneInvoiceButton,
	DeleteInvoiceButton,
	GeneratePdfButton,
	Input,
	Status,
	ViewOnExplorer,
} from 'share'

import ParagraphGroup from 'share/ParagraphGroup'
import PayButton from 'share/PayButton'
import IntentsPayButton from 'share/IntentsPayButton'
import IntentsWithdrawButton from 'share/IntentsWithdrawButton'
import IntentsRefundButton from 'share/IntentsRefundButton'
import {
	Joyride,
	type EventData,
	type Step,
} from 'react-joyride'

import {
	getCustomerRecipientSubtitle,
	getCustomerRecipientTitle, getInvoiceToken, getInvoiceTotalAmount,
	getProtocolByToken, isIntentsInvoice, isInvoiceEditable,
} from 'utils/invoiceUtils'

import { InvoiceReviewStatus } from 'redux/invoice/types'
import ApproveButton from 'share/ApproveButton'
import RejectButton from 'share/RejectButton'
import {
	hasTeamUserRoles
} from 'utils/userUtils'
import { INVOICE_JOYRIDE_COMPLETE } from 'constants/localStorageKeys'
import InvoiceTable from './components/InvoiceTable'
import InvoiceId from './components/InvoiceId'

import './index.scss'

const {
	PRIMARY,
	SUCCESS,
	DANGER,
	SECONDARY,
	MEDIUM_H,
	CONTAINED,
	MARGIN_LEFT,
} = buttonSettings

const filter = createFilterOptions<ITag>();
const customInvoicePattern = /^[0-9a-zA-Z-]{0,64}$/g
const joyrideSteps: Step[] = [{
	target: '.invoice-description-field',
	title: 'Add a brief description for your payment',
	content: 'It helps to understand the purpose of your payment.',
	placement: 'right-start',
	skipBeacon: true,
}, {
	target: '.invoice-qty-field',
	title: 'Add quantity and set the price per unit',
	content: 'For instance, if you have 10 hours at a price of $25 per hour, simply enter those details.\n\nIf you don\'t need to specify a quantity, just enter 1.',
	placement: 'right-start',
	skipBeacon: true,
}, {
	target: '.invoice-unitPrice-field',
	title: 'Specify the price per unit',
	content: 'This allows us to accurately calculate the total amount based on your selected quantity.',
	placement: 'right-start',
	skipBeacon: true,
}, {
	target: '.create-invoice-button',
	title: 'Create payment request',
	content: 'Once everything looks good, simply hit the "Create" button to proceed',
	placement: 'bottom-end',
	skipBeacon: true,
}]

const Invoice: React.FC = () => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()

	const { invoiceId, userId } = useParams()

	if (!invoiceId) {
		navigate(paths.invoices)
	}

	const { pathname } = useLocation()
	const goBackPath = searchParams.get('goBack')

	const {
		currentInvoice,
		currentInvoiceReviews,
		currentInvoiceUserReview,
		isInvoiceLoading,
		isCloneInvoicesRequestSuccess,
		isDeleteInvoicesRequestSuccess,
		isReviewInvoicesRequestSuccess,
		isInvoiceReviewsLoading,
	} = useSelector(selectInvoice)
	const { user, userTeamRoles } = useSelector(selectUser)
	const { currentTag, isTagLoading } = useSelector(selectTag)

	const [comment, setComment] = useState(currentInvoice.comment || '')
	const [customInvoiceId, setCustomInvoiceId] = useState(
		currentInvoice.custom_invoice_id || currentInvoice.invoice_id?.toString() || ''
	)
	const [totalAmount, setTotalAmount] = useState(0)
	const [tags, setTags] = useState<ITag[]>([])
	const [tagOptions, setTagOptions] = useState<ITag[]>([])
	const [tagInputValue, setTagInputValue] = useState('')
	const [isTagsLoading, setIsTagsLoading] = useState(false)
	const [isFirstTagSearch, setIsFirstTagSearch] = useState(false)
	const [isCreateDisabled, setIsCreateDisabled] = useState(true)
	const [isInvoiceCreate, setIsInvoiceCreate] = useState(false)

	const [runJoyride, setRunJoyride] = useState(false)

	const isPrintMode =
		pathname ===
		paths.printInvoice
			.replace(':invoiceId', currentInvoice.id as string)

	const isSubmitDisabled = () => totalAmount <= 0

	const onCreate = () => {
		if (!isCreateDisabled) {
			dispatch(
				updateInvoiceRequest({
					status: 'pending',
				})
			)
		}
	}

	const onEdit = () => {
		dispatch(updateInvoiceRequest({ status: 'draft' }))
	}

	const onGoBack = () => {
		if (isInvoiceCreate && !isCreateDisabled) {
			dispatch(updateInvoiceRequest({ status: 'draft' }))
		}

		navigate(goBackPath ?? paths.invoices)
	}

	const handleJoyrideCallback = (data: EventData) => {
		const { status } = data;

		if (['finished', 'skipped'].includes(status)) {
			localStorage.setItem(INVOICE_JOYRIDE_COMPLETE, 'true')
		}
	}

	useEffect(() => {
		dispatch(getInvoiceRequest({ id: invoiceId as string, userId }))

		return () => {
			if (currentInvoice.id === invoiceId) {
				dispatch(setResetInvoiceData())
			}
		}
	}, [invoiceId])

	useUpdateEffect(() => {
		if (isCloneInvoicesRequestSuccess) {
			navigate(
				paths.invoice.replace(':invoiceId', currentInvoice.id as string),
				{
					replace: true,
				}
			)
		}
	}, [isCloneInvoicesRequestSuccess])

	useUpdateEffect(() => {
		if (isDeleteInvoicesRequestSuccess) {
			navigate(paths.invoices)
		}
	}, [isDeleteInvoicesRequestSuccess])

	useEffect(() => {
		setIsInvoiceCreate(
			currentInvoice.status === 'draft'
			&& isInvoiceEditable(currentInvoice, user, userTeamRoles),
		)
	}, [currentInvoice.status, currentInvoice.author])

	useEffect(() => {
		if (currentInvoice.id) {
			setCustomInvoiceId(
				currentInvoice.custom_invoice_id || currentInvoice.invoice_id?.toString() || ''
			)
			setComment(currentInvoice.comment || '')

			if (user.role === RoleEnumType.COMPANY && currentInvoice.status === 'inReview') {
				dispatch(getInvoiceReviewsRequest({ id: currentInvoice.id }))
			}

			dispatch(getInvoiceChangelogsRequest({ id: currentInvoice.id }))
		}
	}, [currentInvoice.id, currentInvoice.status])

	useUpdateEffect(() => {
		if (isReviewInvoicesRequestSuccess) {
			dispatch(getInvoiceRequest({ id: invoiceId as string, userId }))
			dispatch(getInvoiceReviewsRequest({ id: invoiceId as string }))
			dispatch(getInvoiceChangelogsRequest({ id: invoiceId as string }))
		}
	}, [isReviewInvoicesRequestSuccess])

	useUpdateEffect(() => {
		if (user.role === RoleEnumType.CONTRACTOR
			&& currentInvoice.status === 'pending'
			&& user.protocol === getProtocolByToken(currentInvoice.token)
		) {
			dispatch(getInvoiceRequest({ id: invoiceId as string, userId }))
			dispatch(getInvoiceChangelogsRequest({ id: invoiceId as string }))
		}
	}, [user.protocol, user.account_id])

	useEffect(() => {
		setTags(currentInvoice.tags ?? [])
	}, [currentInvoice.tags])

	useEffect(() => {
		dispatch(setInvoiceComment(comment))
	}, [comment])

	useEffect(() => {
		dispatch(setInvoiceCustomId(customInvoiceId || null))
	}, [customInvoiceId])

	useEffect(() => {
		const isDisabled = isSubmitDisabled()

		setIsCreateDisabled(isDisabled)
	}, [totalAmount])

	useUpdateEffect(() => {
		if (isTagLoading) return

		setIsTagsLoading(true)

		apiMiddleware({
			url: app_config.services.searchTag,
			method: 'POST',
			data: {
				search: tagInputValue,
			},
		}).then((response: { tags: ITag[] }) => {
			setTagOptions(response.tags)

			setIsTagsLoading(false)
		})
	}, [tagInputValue, isFirstTagSearch, isTagLoading])

	useEffect(() => {
		if (currentTag) {
			setTags((prevState) => [...prevState, currentTag])
		}

		return () => {
			dispatch(resetTag())
		}
	}, [currentTag])

	useUpdateEffect(() => {
		navigate(paths.invoices)
	}, [user.role, user.team?.id])

	useLayoutEffect(() => {
		if (user.is_welcome_discarded || localStorage.getItem(INVOICE_JOYRIDE_COMPLETE)) {
			setRunJoyride(false)
		} else if (isInvoiceCreate) {
			const joyrideTargets = document.querySelectorAll('.invoice-joyride-target')

			if (joyrideTargets.length === joyrideSteps.length) {
				setRunJoyride(true)
			}
		}
	})

	return (
		<Article className={isPrintMode ? 'print' : ''}>
			{isInvoiceLoading || currentInvoice.id !== invoiceId ? (
				<span className="loader" />
			) : (
				<>
					<ArticleHeader classNameH2="h2 article__h2">
						{!isPrintMode && (
							<IconButton onClick={onGoBack} className="article__header__back">
								<ArrowBack className="article__header__back-arrow" />
							</IconButton>
						)}
						Payment request #{isInvoiceCreate ? (
						<Input
							value={customInvoiceId}
							onChange={setCustomInvoiceId}
							pattern={customInvoicePattern}
							className="custom-invoice-id"
						/>
					) : (
						<InvoiceId className="h2 text-bold" invoice={currentInvoice} />
					)}&nbsp;
						<Status
							status={currentInvoice.status}
							className="text-normal text-uppercase text-semi-bold"
						/>
						<div className="top-buttons">
							{!isPrintMode && isInvoiceEditable(currentInvoice, user, userTeamRoles) ? (
									<>
										{['draft', 'pending', 'readyToPay', 'inReview']
											.includes(currentInvoice.status) ? (
											<DeleteInvoiceButton
												buttonStyle={`${SECONDARY} ${MEDIUM_H}`}
												invoices={[currentInvoice]}
											>
												Delete
											</DeleteInvoiceButton>
										) : null}
										{isInvoiceCreate ? (
											<Button
												type="submit"
												buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT} create-invoice-button invoice-joyride-target`}
												variant={CONTAINED}
												onClick={onCreate}
												disabled={isCreateDisabled}
											>
												Create
											</Button>
										) : !currentInvoice.created_on_blockchain ? (
											<Button
												type="button"
												variant={CONTAINED}
												buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
												onClick={onEdit}
											>
												Edit
											</Button>
										) : null}
									</>
								) : null}
							{!isPrintMode && user.role === RoleEnumType.COMPANY ? (
								<>
									{/* PayButton drives the escrow flow, which needs a chain and a per-chain
										contract. An Intents payment request settles through the Intents
										treasury instead, so it gets its own pay flow - and no
										receiver_account_id requirement, because the treasury receives the
										funds, not the contractor's linked wallet. */}
									{currentInvoice.status === 'readyToPay'
										&& isIntentsInvoice(currentInvoice) ? (
										<IntentsPayButton
											buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
											invoiceId={currentInvoice.id as string}
											totalAmount={currentInvoice.total_amount}
											onPaid={() =>
												dispatch(getInvoiceRequest({ id: invoiceId as string, userId }))
											}
										/>
									) : null}
									{currentInvoice.receiver_account_id
										&& currentInvoice.status === 'readyToPay'
										&& !isIntentsInvoice(currentInvoice) ? (
										<PayButton
											buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
											invoiceIds={[currentInvoice.id as string]}
										>
											Pay
										</PayButton>
									) : null}
									<Void
										contract={currentInvoice.contract}
										accountId={currentInvoice.sender_account_id}
										buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
										invoiceId={currentInvoice.id}
										invoiceStatus={currentInvoice.status}
										invoiceToken={getInvoiceToken(currentInvoice.token)}
										totalAmount={getInvoiceTotalAmount(currentInvoice)}
									/>
								</>
							) : null}
							{['paid', 'closed', 'void'].includes(currentInvoice?.status || '') && (
									<>
										{!isPrintMode && (
											<CloneInvoiceButton
												invoiceIds={[currentInvoice.id]}
												buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
											>
												Duplicate
											</CloneInvoiceButton>
										)}
										{!!currentInvoice.transactions?.length && (
											<ViewOnExplorer
												transactionHash={currentInvoice.transactions[0].hash}
												buttonStyle={`${SECONDARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
												protocol={getProtocolByToken(currentInvoice.token)}
											>
												View on Explorer
											</ViewOnExplorer>
										)}
										{!isPrintMode && (
											<>
												<GeneratePdfButton>Export as PDF</GeneratePdfButton>
												{user.role === RoleEnumType.CONTRACTOR
												&& isIntentsInvoice(currentInvoice)
												&& currentInvoice.status === 'paid' && (
													<IntentsWithdrawButton
														invoiceId={currentInvoice.id}
														totalAmount={currentInvoice.total_amount}
													/>
												)}
												{user.role === RoleEnumType.COMPANY
												&& isIntentsInvoice(currentInvoice)
												&& currentInvoice.status === 'paid' && (
													<IntentsRefundButton
														invoiceId={currentInvoice.id}
														totalAmount={currentInvoice.total_amount}
													/>
												)}
												{user.role === RoleEnumType.CONTRACTOR
												&& !isIntentsInvoice(currentInvoice) && (
													<Withdraw
														buttonStyle={`${PRIMARY} ${MEDIUM_H} ${MARGIN_LEFT}`}
														contract={currentInvoice.contract}
														accountId={currentInvoice.receiver_account_id}
														invoiceId={currentInvoice.id}
														invoiceStatus={currentInvoice.status}
														invoiceToken={getInvoiceToken(currentInvoice.token)}
														totalAmount={getInvoiceTotalAmount(currentInvoice)}
													/>
												)}
											</>
										)}
									</>
								)}
							{user.role === RoleEnumType.COMPANY
							&& currentInvoice.status === 'inReview'
							&& currentInvoice.author !== user.id
							&& hasTeamUserRoles(userTeamRoles, [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER]) ? (
								<>
									<RejectButton
										invoiceIds={[currentInvoice.id]}
										invoiceId={currentInvoice.id}
										buttonStyle={`${DANGER} ${MEDIUM_H} ${MARGIN_LEFT}`}
										isRejected={currentInvoiceUserReview?.isRejected}
									>
										Reject
									</RejectButton>
									<ApproveButton
										invoiceIds={[currentInvoice.id]}
										invoiceId={currentInvoice.id}
										buttonStyle={`${SUCCESS} ${MEDIUM_H} ${MARGIN_LEFT}`}
										isApproved={currentInvoiceUserReview?.isApproved}
									>
										Approve
									</ApproveButton>
								</>
							) : null}
						</div>
					</ArticleHeader>
					<p
						className={`${
							isPrintMode ? 'p-l' : 'invoice-created'
						} text-dark-grey text-small`}
					>
						Created:&nbsp;
						{currentInvoice.created_at
							? new Date(
									Date.parse(currentInvoice.created_at)
							  ).toLocaleDateString(undefined, {
									day: 'numeric',
									month: 'short',
									year: 'numeric',
									hour: '2-digit',
									minute: '2-digit',
									hour12: false
							  })
							: ''}
						<br />
						Created by:&nbsp;
						{getCustomerRecipientTitle(
							currentInvoice?.author === currentInvoice.receiver?.id
								? currentInvoice.receiver
								: currentInvoice.sender,
							currentInvoice.team,
							currentInvoice?.author === currentInvoice.receiver?.id
								? RoleEnumType.CONTRACTOR
								: RoleEnumType.COMPANY
						)}
					</p>
					{user.role === RoleEnumType.COMPANY && currentInvoice.status === 'inReview' ? (
						<div className="width-full p-t-half p-r p-l">
							<div
								className="invoice-reviews grey-box flex align-items-center width-full"
							>
								<p className="text-small text-dark-grey">Reviews:</p>
								{isInvoiceReviewsLoading ? (
									<CircularProgress
										className="m-l-half"
										color="primary"
										size={12}
										thickness={5}
									/>
								) : currentInvoiceReviews.length
									? currentInvoiceReviews.map(invoiceReview => (
									<Tooltip
										key={invoiceReview.reviewer.email}
										title={invoiceReview.comment}
										placement="top"
										arrow
										enterDelay={0}
										disableTouchListener
										disableFocusListener
									>
										<div
											className={`flex align-items-center m-l-half text-dark-grey ${invoiceReview.comment ? 'review-with-comment': ''}`}
										>
											{invoiceReview.status === InvoiceReviewStatus.APPROVED ? (
												<CheckCircle shapeRendering="geometricPrecision"
																		 className="success-gradient"/>
											) : null}
											{invoiceReview.status === InvoiceReviewStatus.REJECTED ? (
												<Cancel shapeRendering="geometricPrecision"
																className="danger-gradient"/>
											) : null}
											{invoiceReview.status === InvoiceReviewStatus.AWAITING ? (
												<AccessTime shapeRendering="geometricPrecision"/>
											) : null}&nbsp;
											<span className={`text-small text-dark-grey ${invoiceReview.comment ? 'text-bold': ''}`}>
												{getCustomerRecipientTitle(invoiceReview.reviewer)}
											</span>
											{invoiceReview.comment ? (
												<>
													&nbsp;(<Feedback shapeRendering="geometricPrecision" />)
												</>
											) : null}
										</div>
									</Tooltip>
								)) : (
									<span className="text-small text-dark-grey">&nbsp;no reviews yet</span>
								)}
							</div>
						</div>
					) : null}
					<div className="flex width-full padding m-b">
						<ParagraphGroup
							h3="Client"
							semiBoldParagraph={
								<span className="h4 text-bold">
									{getCustomerRecipientTitle(
										currentInvoice.sender,
										currentInvoice.team,
										RoleEnumType.COMPANY
									)}
								</span>
							}
							extraSmallParagraph={
								<span className="text-small">
									{getCustomerRecipientSubtitle(
										currentInvoice.sender,
										currentInvoice.team,
										RoleEnumType.COMPANY
									)}
								</span>
							}
							className={`grey-box half ${isPrintMode ? '' : 'p-l p-r'}`}
						>
							{currentInvoice.sender_account_id ? (
								<div className="flex align-items-center">
									<Wallet />
									<p className="text-smaller text-dark">
										&nbsp;{currentInvoice.sender_account_id}
									</p>
								</div>
							) : null}
						</ParagraphGroup>
						<ParagraphGroup
							h3="Contractor"
							semiBoldParagraph={
								<>
									<span className="h4 text-bold">
										{getCustomerRecipientTitle(
											currentInvoice.receiver,
											currentInvoice.team,
											RoleEnumType.CONTRACTOR
										)}
									</span>&nbsp;
									{currentInvoice.receiver.name ? (
										<span className="text-small">
											{getCustomerRecipientSubtitle(
												currentInvoice.receiver,
												currentInvoice.team,
												RoleEnumType.CONTRACTOR,
											)}
										</span>
									) : null}
								</>
							}
							extraSmallParagraph={
								<span className="text-small">
									{currentInvoice.receiver.address
										? currentInvoice.receiver.address
										: 'n/a'
									}
								</span>
							}
							className={`grey-box half ${
								isPrintMode ? '' : 'p-l p-r'
							} m-l-half`}
						>
							{!isInvoiceCreate && currentInvoice.receiver_account_id ? (
								<div className="flex align-items-center">
									<Wallet />
									<p className="text-smaller text-dark">
										&nbsp;{currentInvoice.receiver_account_id}
									</p>
								</div>
							) : null}
						</ParagraphGroup>
					</div>
					<InvoiceTable
						isInvoiceCreate={isInvoiceCreate}
						currentInvoice={currentInvoice}
						totalAmount={totalAmount}
						setTotalAmount={setTotalAmount}
					/>
					<div className="padding width-full">
						{!isPrintMode && (
							<div className="grey-box p-t-half p-b-half p-l p-r m-b-half">
								<Autocomplete
									value={tags}
									openOnFocus
									multiple
									freeSolo
									disableClearable
									filterSelectedOptions
									noOptionsText="Tags not found"
									options={tagOptions}
									onChange={(
										event: React.SyntheticEvent,
										newValue: (string | ITag)[],
										reason: AutocompleteChangeReason,
										details?: AutocompleteChangeDetails<ITag>
									) => {
										setTagOptions([])

										if (reason === 'removeOption' && details?.option) {
											dispatch(
												deleteTagRequest({
													id: details?.option.id as string,
												})
											)

											setTags(newValue as ITag[])
										} else if (
											['selectOption', 'createOption'].includes(reason)
										) {
											const lastValue = newValue[newValue.length - 1]

											if (typeof lastValue === 'string' || typeof lastValue.inputValue === 'string') {
												const value = typeof lastValue === 'string'
													? lastValue
													: lastValue.inputValue as string;

												const isAlreadyAdded = [...tags, ...tagOptions].some(
														(cValue) => (cValue as ITag).title === value
													)

												if (isAlreadyAdded) return

												dispatch(
													createTagRequest({
														title: value
													})
												)
											} else {
												dispatch(
													updateTagRequest({
														id: lastValue.id,
													})
												)
											}
										}
									}}
									onInputChange={(event, newInputValue) => {
										setTagInputValue(newInputValue)
									}}
									filterOptions={(options, params) => {
										const filtered = filter(options, params);

										const { inputValue } = params;
										// Suggest the creation of a new value
										const isExisting = [...tags, ...tagOptions].some((option) => inputValue === option.title);
										if (inputValue !== '' && !isExisting) {
											filtered.push({
												id: '',
												title: `Create "${inputValue}" tag`,
												inputValue,
											});
										}

										return filtered;
									}}
									isOptionEqualToValue={(tag, value) =>
										tag.title === (typeof value === 'string' ? value : value.title)
									}
									getOptionLabel={(tag) => (tag as ITag).title}
									renderValue={(rTags, getItemProps) =>
										rTags.map((tag, index) => (
											<Chip
												{...getItemProps({ index })}
												variant="outlined"
												label={typeof tag === 'string' ? tag : tag.title}
												className="tag-chip tag-chip_correct"
												deleteIcon={<Clear fontSize="small" />}
											/>
										))
									}
									renderInput={(params) => (
										<TextField
											{...params}
											variant="standard"
											label="Tags"
											onFocus={() =>
												!isFirstTagSearch && setIsFirstTagSearch(true)
											}
											slotProps={{
												...params.slotProps,
												input: {
													...params.slotProps.input,
													endAdornment: (
														<>
															{isTagsLoading || isTagLoading ? (
																<CircularProgress size={24} thickness={5} />
															) : null}
															{params.slotProps.input.endAdornment}
														</>
													),
												},
											}}
										/>
									)}
									renderOption={(props, option, { inputValue }) => {
										const matches = match(option.title, inputValue, {
											insideWords: true,
										})
										const parts = parse(option.title, matches)

										return (
											<li {...props}>
												<div>
													{parts.map((part, index) => (
														<span
															key={part.text + index.toString()}
															className={`${part.highlight ? 'text-bold' : ''}`}
														>
															{part.text}
														</span>
													))}
												</div>
											</li>
										)
									}}
								/>
							</div>
						)}
						{isInvoiceCreate ? (
							<div className="grey-box p-t-half p-b-half p-l p-r">
								<Input value={comment} onChange={setComment} label="Note" />
							</div>
						) : (
							<ParagraphGroup
								h3="Note:"
								semiBoldParagraph={currentInvoice.comment || '-'}
								className={`grey-box ${
									isPrintMode ? '' : 'p-t-half p-b-half p-l p-r'
								}`}
							/>
						)}
					</div>

					{!isPrintMode && isInvoiceCreate && runJoyride ? (
						<Joyride
							continuous
							options={{
								showProgress: true,
								textColor: '#222227',
								// v3 replaces hideCloseButton/showSkipButton with an explicit
								// button list; the default is ['back', 'close', 'primary'].
								buttons: ['back', 'primary', 'skip'],
							}}
							onEvent={handleJoyrideCallback}
							run
							styles={{
								tooltip: {
									borderRadius: 12,
									fontSize: 14,
									padding: 24,
								},
								tooltipContainer: {
									textAlign: 'left',
								},
								tooltipTitle: {
									fontSize: 16,
									fontWeight: '500',
									margin: '0 0 12px 0',
								},
								tooltipContent: {
									padding: '12px 0',
									whiteSpace: 'pre-line'
								},
								buttonSkip: {
									fontSize: 12,
									color: '#111012',
									font: '500 14px "Roboto Flex", sans-serif',
								},
								buttonBack: {
									marginLeft: 'auto',
									marginRight: '12px',
									color: '#111012',
									font: '500 14px "Roboto Flex", sans-serif',
									background: 'rgba(50, 42, 135, 0.1019607843)',
									padding: '11px 24px',
									borderRadius: 40,
								},
								buttonPrimary: {
									borderRadius: 40,
									color: '#fff',
									padding: '11px 24px',
									background: 'linear-gradient(247.79deg, #564ae4 -1.4%, #d07ce6 106.77%)'
								},
							}}
							steps={joyrideSteps}
						/>
					) : null}
				</>
			)}
		</Article>
	)
}

export default Invoice
