import { ITeamRoleUser, TeamRoleEnumType } from 'redux/user/types'

export type IMemberRolesList = Record<string, TeamRoleEnumType[]>

export interface IMemberListState {
	memberList: ITeamRoleUser[]
	memberRolesList: IMemberRolesList
	isLoading: boolean
	isInviteMemberModalOpened: boolean
	isInviteMemberLoading: boolean
	isInviteMemberSuccess: boolean
	isTriggerTeamMemberRoleLoading: boolean
	isTriggerTeamMemberRoleSuccess: boolean
	isDeleteTeamMemberSuccess: boolean
}

export interface IInviteMemberRequest {
	emails: string[]
	protocol: string
}

export interface ITriggerTeamMemberRoleRequest {
	role: TeamRoleEnumType
	userId: string
	isAdding: boolean
}

export interface IDeleteTeamMemberRequest {
	id: string
}
