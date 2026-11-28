import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectPay = createSelector(
	(state: IStore) => state.pay,
	(pay) => pay
)
