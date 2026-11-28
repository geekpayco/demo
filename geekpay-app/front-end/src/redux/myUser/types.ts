import { ITeamRoleUser } from 'redux/user/types'

export interface IMyUserState {
	isMyUserLoading: boolean
	isDeleteMyUserSuccess: boolean
	myUser: ITeamRoleUser
}

export interface IMyUserRequest {
	id: string
}
