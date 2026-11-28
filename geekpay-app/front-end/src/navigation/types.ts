export interface IRouteParams {
	component: React.JSX.Element
}

export interface IAppRouterProps {
	path: string
	element: React.JSX.Element
	rest?: Record<string, unknown>
	children?: IAppRouterProps[]
}
