import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectWithdraw = createSelector(
	(state: IStore) => state.withdraw,
	(withdrawState) => withdrawState
)
