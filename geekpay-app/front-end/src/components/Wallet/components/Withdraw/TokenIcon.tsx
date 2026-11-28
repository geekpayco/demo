import React, { useEffect, useState } from 'react'

// ---------------------------------------------------------------------------
// Avatar fallback — letter circle with deterministic colour
// ---------------------------------------------------------------------------

const AVATAR_COLORS = ['#6c63ff', '#e84393', '#00c3a0', '#f5a623', '#4a90d9', '#e05252']
const avatarColor = (s: string) => AVATAR_COLORS[s.charCodeAt(0) % AVATAR_COLORS.length]

export const TokenAvatar: React.FC<{ symbol: string; size: number; className?: string }> = ({
	symbol,
	size,
	className = '',
}) => (
	<span
		aria-hidden="true"
		className={className}
		style={{
			display: 'inline-flex',
			alignItems: 'center',
			justifyContent: 'center',
			width: size,
			height: size,
			borderRadius: '50%',
			background: avatarColor(symbol),
			color: '#fff',
			fontSize: Math.round(size * 0.42),
			fontWeight: 700,
			flexShrink: 0,
			userSelect: 'none',
		}}
	>
		{symbol.slice(0, 2).toUpperCase()}
	</span>
)

// ---------------------------------------------------------------------------
// Ledger CoinGecko mapping — cached in localStorage for 24 h
// ---------------------------------------------------------------------------

const LEDGER_ICON_MAP_URL = 'https://mapping-service.api.ledger.com/v1/coingecko/mapped-assets'
const LEDGER_ICON_LS_KEY = 'ledger_cgk_icon_map'
const LEDGER_ICON_TTL_MS = 24 * 60 * 60 * 1000

interface LedgerIconCache {
	timestamp: number
	map: Record<string, string>
}

function loadCachedIconMap(): Record<string, string> {
	try {
		const raw = localStorage.getItem(LEDGER_ICON_LS_KEY)
		if (raw) {
			const { timestamp, map } = JSON.parse(raw) as LedgerIconCache
			if (Date.now() - timestamp < LEDGER_ICON_TTL_MS) return map
		}
	} catch { /* ignore */ }
	return {}
}

// ---------------------------------------------------------------------------
// Module-level singleton map — lazy fetch, deduplicated across all instances
// ---------------------------------------------------------------------------

let moduleIconMap: Record<string, string> = loadCachedIconMap()
let fetchState: 'idle' | 'loading' | 'done' =
	Object.keys(moduleIconMap).length > 0 ? 'done' : 'idle'
const mapSubscribers = new Set<() => void>()

function ensureIconMapLoaded(): void {
	if (fetchState !== 'idle') return
	fetchState = 'loading'
	fetch(LEDGER_ICON_MAP_URL)
		.then((r) => r.json())
		.then((entries: Array<{ ticker?: string; data?: { img?: string } | null }>) => {
			const map: Record<string, string> = {}
			for (const entry of entries) {
				if (entry.ticker && entry.data?.img) {
					map[entry.ticker.toUpperCase()] = entry.data.img
				}
			}
			moduleIconMap = map
			fetchState = 'done'
			try {
				localStorage.setItem(LEDGER_ICON_LS_KEY, JSON.stringify({ timestamp: Date.now(), map }))
			} catch { /* ignore */ }
			mapSubscribers.forEach((fn) => fn())
		})
		.catch(() => {
			fetchState = 'idle' // allow retry on next render
		})
}

// ---------------------------------------------------------------------------
// CryptoIcon — lazy-loads the map on first render, falls back to TokenAvatar
// ---------------------------------------------------------------------------

export const CryptoIcon: React.FC<{ symbol: string; size: number; className?: string }> = ({
	symbol,
	size,
	className = '',
}) => {
	const [, forceUpdate] = useState(0)
	const [failed, setFailed] = useState(false)

	useEffect(() => {
		if (moduleIconMap[symbol.toUpperCase()]) return // already resolved
		const cb = () => forceUpdate((n) => n + 1)
		mapSubscribers.add(cb)
		ensureIconMapLoaded()
		return () => { mapSubscribers.delete(cb) }
	}, [symbol])

	const iconUrl = moduleIconMap[symbol.toUpperCase()]
	if (!iconUrl || failed) return <TokenAvatar symbol={symbol} size={size} className={className} />
	return (
		<img
			src={iconUrl}
			alt={symbol}
			width={size}
			height={size}
			className={className}
			style={{ flexShrink: 0, borderRadius: '50%' }}
			onError={() => setFailed(true)}
		/>
	)
}
