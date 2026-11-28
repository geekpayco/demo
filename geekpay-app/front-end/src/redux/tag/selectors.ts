import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectTag = createSelector(
	(state: IStore) => state.tag,
	(tagState) => tagState
)
