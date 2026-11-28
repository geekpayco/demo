import { keyStores } from 'near-api-js'

export default function getConfig(env: string) {
	switch (env) {
		case 'mainnet':
			return {
				networkId: 'mainnet',
				nodeUrl: 'https://free.rpc.fastnear.com',
				walletUrl: 'https://app.mynearwallet.com',
				helperUrl: 'https://helper.mainnet.near.org',
				explorerUrl: 'https://nearblocks.io',
				indexerUrl: 'https://api.fastnear.com/v0',
				keyStore: new keyStores.BrowserLocalStorageKeyStore(),
			}
		case 'testnet':
			return {
				networkId: 'testnet',
				nodeUrl: 'https://test.rpc.fastnear.com',
				walletUrl: 'https://testnet.mynearwallet.com',
				helperUrl: 'https://helper.testnet.near.org',
				explorerUrl: 'https://testnet.nearblocks.io',
				indexerUrl: 'https://test.api.fastnear.com/v0',
				keyStore: new keyStores.BrowserLocalStorageKeyStore(),
			}
		default:
			throw Error(
				`Unconfigured environment '${env}'. Can be configured in src/config.js.`
			)
	}
}
