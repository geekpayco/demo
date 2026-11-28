import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectMyUser = createSelector(
	(state: IStore) => state.myUser,
	(myUserState) => myUserState
)
