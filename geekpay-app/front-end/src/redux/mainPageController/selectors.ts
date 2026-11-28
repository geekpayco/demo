import { createSelector } from '@reduxjs/toolkit'
import { IStore } from 'redux/types'

export const selectMainPage = createSelector(
	(state: IStore) => state.mainPageController,
	(mainPageController) => mainPageController.mainPage
)
