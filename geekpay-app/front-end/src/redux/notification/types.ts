export interface INotificationState {
	isOpen: boolean
	message: string
	notificationType: 'error' | 'success' | 'warning' | 'info' | null
	preventDuplicate?: boolean
}
