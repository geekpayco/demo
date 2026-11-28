import { Clear } from '@mui/icons-material'
import { Autocomplete, TextField, Chip } from '@mui/material'
import { validate as emailValidator } from 'email-validator'
import React, {
	forwardRef,
	useEffect,
	useRef,
	useState,
	useImperativeHandle,
} from 'react'
import { HelperText } from 'share'

interface IEmailInput {
	addEmails: (emails: string[]) => void
	setIsButtonDisabled: (value: boolean) => void
}

export type IEmailInputHandle = {
	onSubmit: () => void
}

type IEmailData = {
	email: string
	isCorrectEmail: boolean
}

const getEmailIsCorrect = (emailData: string): IEmailData => {
	const [email, isCorrect] = emailData.split('|')
	return { email, isCorrectEmail: Boolean(+isCorrect) }
}

const errorCounter = (emailData: string[]) => {
	const errorCount = emailData.reduce(
		(inCorrectEmailCount, nextEmailData) =>
			inCorrectEmailCount +
			(getEmailIsCorrect(nextEmailData).isCorrectEmail ? 0 : 1),
		0
	)

	return errorCount
}

const EmailInput = forwardRef<IEmailInputHandle, IEmailInput>(
	({ addEmails, setIsButtonDisabled }, ref) => {
		const [items, setItems] = useState<string[]>([])
		const [textFieldValue, setTextFieldValue] = useState('')
		const [error, setError] = useState<null | string>(null)

		const typeOfHTMLElement = useRef({ type: 'input', outerText: '' })

		useEffect(() => {
			setIsButtonDisabled(!!error)
		}, [error])

		const setErrorByCount = (errorCount: number) => {
			setError(
				errorCount ? `Invalid ${errorCount > 1 ? 'emails' : 'email'}` : null
			)
		}

		const isInList = (email: string) =>
			items.some((emailData) => getEmailIsCorrect(emailData).email === email)

		const isEmail = (email: string) => emailValidator(email)

		const isValid = (email: string) => {
			let emailError = null

			if (isInList(email)) {
				emailError = `${email} has already been added.`
			}

			if (!isEmail(email)) {
				emailError = `${email} is not a valid email address.`
			}

			if (emailError) {
				setError(emailError)
				return false
			}

			return true
		}

		useEffect(() => {
			const errorCount = errorCounter(items)

			setErrorByCount(errorCount)

			addEmails(items)
		}, [items])

		const onClickDeleteAll = () => {
			setItems([])
			setTextFieldValue('')
			setError(null)
		}

		const handleChange = (
			_: React.SyntheticEvent,
			inputValue: string,
			reason: string
		) => {
			if (reason === 'input') {
				setTextFieldValue(inputValue)
				setError(null)
			} else if (reason === 'clear') onClickDeleteAll()
		}

		const handleDelete = (emailForDelete: string) => {
			setItems(
				items.filter(
					(emailData) => emailForDelete !== getEmailIsCorrect(emailData).email
				)
			)
		}

		const handlePaste = (event: React.ClipboardEvent) => {
			event.preventDefault()

			const paste = event.clipboardData
				.getData('text')
				.trim()
				.split(/[^0-9a-z.+@-]{1,}/gi)

			const emails: string[] = [...new Set(paste)]

			if (emails) {
				const toBeAdded = emails
					.filter((email: string) => !isInList(email))
					.map((email) => `${email}|${+isEmail(email)}`)

				const errorCount = errorCounter(toBeAdded)

				setErrorByCount(errorCount)

				setItems([...items, ...toBeAdded])
			}
		}

		const tryToAddTextFieldValue = () => {
			const valueTrimed = textFieldValue.trim()

			if (valueTrimed && isValid(valueTrimed)) {
				// eslint-disable-next-line no-debugger
				setItems([...items, `${valueTrimed}|1`])
				setTextFieldValue('')
			}
		}

		const handleKeyDown = (event: React.KeyboardEvent) => {
			const keyBoard = event.key

			if (['Enter', 'Tab', ',', ' '].includes(keyBoard)) {
				event.preventDefault()

				tryToAddTextFieldValue()
			} else if (keyBoard === 'Backspace') {
				if (typeOfHTMLElement.current.type === 'div') {
					handleDelete(typeOfHTMLElement.current.outerText)
				} else if (
					typeOfHTMLElement.current.type === 'input' &&
					textFieldValue === ''
				) {
					setItems([...items])
				}
			}
		}

		const handleFocus = (event: React.FocusEvent<HTMLDivElement>) => {
			const element = event.target

			typeOfHTMLElement.current.type = element.localName
			typeOfHTMLElement.current.outerText = element.outerText
		}

		useImperativeHandle(ref, () => ({
			onSubmit() {
				tryToAddTextFieldValue()
			},
		}))

		return (
			<>
				<Autocomplete
					value={items}
					onKeyDown={handleKeyDown}
					onPaste={handlePaste}
					inputValue={textFieldValue}
					onInputChange={handleChange}
					open={false}
					onFocus={handleFocus}
					multiple
					options={['we do not need that']}
					freeSolo
					renderValue={(value: string[], getItemProps) =>
						value.map((emailData, index) => {
							const { email, isCorrectEmail } = getEmailIsCorrect(emailData)

							return (
								<Chip
									{...getItemProps({ index })}
									variant="outlined"
									label={email}
									className={`tag-chip tag-chip${
										isCorrectEmail ? '_correct' : '_incorrect'
									}`}
									deleteIcon={<Clear fontSize="small" />}
									onDelete={() => handleDelete(email)}
								/>
							)
						})
					}
					renderInput={(params) => (
						<TextField
							{...params}
							variant="standard"
							label="Email"
							slotProps={{
								...params.slotProps,
								htmlInput: { ...params.slotProps.htmlInput, value: textFieldValue },
							}}
						/>
					)}
				/>
				<HelperText className={error ? '' : 'd-none'}>{error || ''}</HelperText>
			</>
		)
	}
)

export default EmailInput
