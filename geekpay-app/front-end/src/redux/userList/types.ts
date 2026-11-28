import { ITeamRoleUser } from 'redux/user/types'

export interface IUserListState {
	userList: ITeamRoleUser[]
	isLoading: boolean
	isInviteUserModalOpened: boolean
	isInviteUserLoading: boolean
	isInviteUserSuccess: boolean
	isJoinUserLoading: boolean
	isJoinUserSuccess: boolean
}

export interface IInviteUserRequest {
	emails: string[]
	protocol: string
}

export interface IJoinUserRequest {
	inviteCode: string
	role: string
}

export interface IInviteUserModal {
	isOpened: boolean
}
