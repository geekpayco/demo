import React from 'react'
import SignInUpForm, { ITypeOfForm } from 'components/SignInUpForm'
import { Helmet, HelmetProvider } from 'react-helmet-async'
import app_config from 'config/app_config'

const baseUrl = app_config.env.REACT_APP_BASE_URL

interface ISignUpFormProps {
	type?: ITypeOfForm
}
const Auth: React.FC<ISignUpFormProps> = ({ type = 'signUp' }) => (
	<HelmetProvider>
		<Helmet>
			<link rel="canonical" href={`${baseUrl}${window.location.pathname}`} />
		</Helmet>

		<SignInUpForm key={type} type={type} />
	</HelmetProvider>
)

export default Auth
