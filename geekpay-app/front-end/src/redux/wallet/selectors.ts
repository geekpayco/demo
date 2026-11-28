import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectActiveWallet = createSelector(
	(state: IStore) => state.activeWallet,
	(activeWallet) => activeWallet
)
