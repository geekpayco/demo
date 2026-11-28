import { INearIntentsToken } from 'services/nearIntents'

export interface INearIntentsState {
	tokens: INearIntentsToken[]
	isLoadingTokens: boolean
	tokensError: string | null
}

export const NEAR_INTENTS_SUPPORTED_CHAINS = ['near', 'eth', 'bsc', 'pol', 'tron'] as const

export type NearIntentsSupportedChain = typeof NEAR_INTENTS_SUPPORTED_CHAINS[number]
