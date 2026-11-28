import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectNearIntents = createSelector(
	(state: IStore) => state.nearIntents,
	(nearIntentsState) => nearIntentsState
)
