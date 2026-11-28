import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectSingleSignOnData = createSelector(
	(state: IStore) => state.singleSignOn,
	(singleSignOnState) => singleSignOnState
)
