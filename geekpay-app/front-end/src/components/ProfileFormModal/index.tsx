import { yupResolver } from '@hookform/resolvers/yup'
import { IconButton } from '@mui/material'
import React, { Fragment, useEffect } from 'react'
import { Controller, SubmitHandler, useForm } from 'react-hook-form'
import { useDispatch, useSelector } from 'react-redux'
import { Clear } from '@mui/icons-material'
import { setUserProfileRequest } from 'redux/user/reducer'
import { selectUser } from 'redux/user/selectors'
import { IUserProfileFormData, RoleEnumType } from 'redux/user/types'

import { ToggleGroupButton, Button, H2, HelperText, Input } from 'share'

import buttonStyles from 'constants/buttonSettings'

import { roleList } from 'utils/wallets'
import * as Yup from 'yup'

const { PRIMARY, SECONDARY, MEDIUM_H, FULL_W, CONTAINED, MARGIN_LEFT } =
	buttonStyles

type IFormNameTypes = 'name' | 'surname' | 'email' |  'address' | 'role'

interface FormMapper {
	name: IFormNameTypes
	label: string
	type: string
}

const profileSchema = Yup.object().shape({
	name: Yup.string().required('Name is required'),
	surname: Yup.string().required('Surname is required'),
	email: Yup.string().required('Email is required'),
	role: Yup.mixed().oneOf(
		[RoleEnumType.COMPANY, RoleEnumType.CONTRACTOR],
		'Role is required'
	),
})

const FORM_MAPPER: FormMapper[] = [
	{
		name: 'name',
		label: 'Name',
		type: 'text',
	},
	{
		name: 'surname',
		label: 'Surname',
		type: 'text',
	},
	{
		name: 'email',
		label: 'Email',
		type: 'text',
	},
	{
		name: 'address',
		label: 'Address',
		type: 'text',
	},
	{
		name: 'role',
		label: 'Account role',
		type: 'buttonGroup',
	},
]

interface IProfileFormModal {
	onClose: () => void
}

const ProfileFormModal: React.FC<IProfileFormModal> = ({ onClose }) => {
	const dispatch = useDispatch()

	const { isSetUserProfileLoading, user } = useSelector(selectUser)

	const onSubmit: SubmitHandler<IUserProfileFormData> = (formData) => {
		dispatch(setUserProfileRequest(formData))

		onClose()
	}

	const {
		handleSubmit,
		control,
		reset,
		formState: { errors, isValid },
	} = useForm<IUserProfileFormData>({
		mode: 'onChange',
		defaultValues: {
			name: user.name,
			surname: user.surname,
			email: user.email,
			address: user.address ?? '',
			role: user.role,
		},
		resolver: yupResolver(profileSchema),
	})

	useEffect(() => {
		reset({
			name: user.name,
			surname: user.surname,
			email: user.email,
			address: user.address ?? '',
			role: user.role,
		})
	}, [user])

	return (
		<>
			<H2 className="flex align-items-center text-semi-bold justify-center">
				Edit personal information
				<IconButton onClick={onClose} className="close">
					<Clear fontSize="large" />
				</IconButton>
			</H2>

			<form className="flex-column" onSubmit={handleSubmit(onSubmit)}>
				<div className="form__wrapper-inputs">
					{FORM_MAPPER.map((input) => (
						<Fragment key={input.name}>
							<Controller
								name={input.name}
								control={control}
								defaultValue=""
								render={({ field: { onChange, value } }) =>
									input.type === 'text' ? (
										<Input
											label={input.label}
											type={input.type}
											value={value}
											onChange={onChange}
											inputProps={{
												disabled: input.name === 'email' ? true : null,
											}}
										/>
									) : (
										<ToggleGroupButton
											label={input.label}
											value={value}
											onChange={onChange}
											groupList={roleList}
										/>
									)
								}
							/>
							<HelperText
								className={errors[input.name] && !isValid ? '' : 'invisible'}
							>
								{errors[input.name]?.message || 'invisible'}
							</HelperText>
						</Fragment>
					))}
				</div>

				<div className="form__buttons m-t-half">
					<Button
						type="button"
						buttonStyle={`${SECONDARY} ${MEDIUM_H} ${FULL_W}`}
						variant={CONTAINED}
						onClick={onClose}
					>
						Cancel
					</Button>
					<Button
						type="submit"
						buttonStyle={`${PRIMARY} ${FULL_W} ${MEDIUM_H} ${MARGIN_LEFT}`}
						variant={CONTAINED}
						disabled={!isValid}
					>
						Save
					</Button>
				</div>
			</form>

			{isSetUserProfileLoading ? <span className="loader" /> : null}
		</>
	)
}

export default ProfileFormModal
