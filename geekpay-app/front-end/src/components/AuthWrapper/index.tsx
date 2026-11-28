import React from 'react'
import { Outlet } from 'react-router'

import './index.scss'

const AuthWrapper = () => (
	<div className="root-wrapper">
		<div className="wrapper">
			<Outlet />
		</div>
	</div>
)

export default AuthWrapper
