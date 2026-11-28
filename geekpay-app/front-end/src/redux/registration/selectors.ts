import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectRegistrationData = createSelector(
	(state: IStore) => state.registration,
	(registrationState) => registrationState
)
