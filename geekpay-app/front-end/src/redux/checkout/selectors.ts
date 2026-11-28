import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectCheckoutData = createSelector(
	(state: IStore) => state.checkout,
	(checkout) => checkout
)
