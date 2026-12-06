const guard = 'https://solguard.kkcareer.top'
const alpha = 'https://alpha.kkcareer.top'

export const presets = [
  { symbol: 'SOL', mint: 'So11111111111111111111111111111111111111112' },
  { symbol: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { symbol: 'MNDE', mint: 'MNDEFzGvMt87ueuHvVU9VcTqsAP5b3fTGPsHuuPA5ey' },
  { symbol: 'WIF', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
  { symbol: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { symbol: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
]
const sol = presets[0].mint
const usdc = presets[4].mint

type Num = number | string | null
type Rule = { code: string; severity: 'INFO' | 'WARN' | 'BLOCK'; text: string }
type Authority = { verified: boolean; mint_authority?: string | null; freeze_authority?: string | null }
type Pool = {
  address: string
  name: string
  dex: string
  base_mint: string
  quote_mint: string
  base_price_usd: Num
  quote_price_usd: Num
  tvl_usd: Num
  volume_usd: Num
}
type ScoutPool = {
  address: string
  mint: string
  name: string
  authority: Authority
  risk: { score: number; decision: string; rules: Rule[] }
  change_24h_pct: Num
  liquidity_usd: Num
  price_usd: Num
  volume_24h_usd: Num
}
type Scout = { pools: ScoutPool[]; observed_at: string }
type Swap = {
  authorities: Record<string, Authority>
  input_mint: string
  output_mint: string
  market_reference_usd: Num
  observed_at: string
  rules: Rule[]
  evidence: Record<string, {
    provider: string
    label: string
    excerpt?: {
      attributes?: { price_change_percentage?: { h24?: Num } }
      relationships?: { base_token?: { data?: { id?: string } } }
    }
  }>
}
type Policy = { min_pool_usd: number; high_turnover_ratio: number; risk_points: Record<string, number> }
type Alpha = { rows: Pool[]; generated_at: string; sources: { provider: string; endpoint: string; status: string }[] }

export type Scan = {
  mint: string
  name: string
  price: number | null
  liquidity: number | null
  volume: number | null
  change: number | null
  score: number | null
  decision: string
  authority?: Authority
  flags: Rule[]
  observed: string | null
  errors: string[]
}
export type RadarRow = Pool & { change: number | null; score: number | null; turnover: number | null }
export type Radar = { rows: RadarRow[]; observed: string; pro: boolean; riskReady: boolean }

export function numeric(value: Num | undefined): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function turnover(volume: number | null, liquidity: number | null): number | null {
  return volume != null && liquidity != null && liquidity > 0 ? volume / liquidity : null
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

async function json<T>(url: string, signal: AbortSignal, body?: object): Promise<T> {
  const result = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'SolGuardPocket/0.1.0 (Android; Solana Mobile)',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    signal,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!result.ok) throw new Error(`HTTP ${result.status}`)
  return result.json()
}

let profileCache: { until: number; data: Scout } | undefined

async function scout(signal: AbortSignal, fresh = false) {
  if (!fresh && profileCache && profileCache.until > Date.now()) return profileCache.data
  const data = await json<Scout>(guard + '/api/scout', signal)
  profileCache = { until: Date.now() + 45_000, data }
  return data
}

export async function loadRadar(signal: AbortSignal, fresh: boolean): Promise<Radar> {
  const [alphaData, riskData] = await Promise.allSettled([
    json<Alpha>(alpha + '/api/pools/trending', signal),
    scout(signal, fresh),
  ])
  if (alphaData.status === 'rejected') throw alphaData.reason
  const data = alphaData.value
  const risks = riskData.status === 'fulfilled' ? riskData.value.pools : []
  const seen = new Set<string>()
  const rows: RadarRow[] = []
  for (const row of data.rows) {
    if (!row.base_mint || seen.has(row.base_mint)) continue
    seen.add(row.base_mint)
    const risk = risks.find((pool) => pool.address === row.address)
    rows.push({
      ...row,
      change: numeric(risk?.change_24h_pct),
      score: risk?.risk.score ?? null,
      turnover: turnover(numeric(row.volume_usd), numeric(row.tvl_usd)),
    })
  }
  return {
    rows,
    observed: data.generated_at,
    pro: data.sources.some((s) => s.provider === 'CoinGecko' && s.endpoint.startsWith('https://pro-api.coingecko.com/')),
    riskReady: riskData.status === 'fulfilled',
  }
}

export async function scanMint(mint: string, signal: AbortSignal): Promise<Scan> {
  const [market, quote, scoutResult, policy] = await Promise.allSettled([
    json<Alpha>(alpha + '/api/pools/compare?token=' + encodeURIComponent(mint), signal),
    json<Swap>(guard + '/api/swap', signal, {
      input_mint: mint === sol ? usdc : sol,
      output_mint: mint,
      amount: mint === sol ? '1' : '0.01',
    }),
    scout(signal),
    json<Policy>(guard + '/api/policy', signal),
  ])
  const pools = market.status === 'fulfilled' ? market.value.rows : []
  const best = pools
    .filter((p) => p.base_mint === mint || p.quote_mint === mint)
    .sort((a, b) => (numeric(b.tvl_usd) ?? -1) - (numeric(a.tvl_usd) ?? -1))[0]
  const ranked = scoutResult.status === 'fulfilled'
    ? scoutResult.value.pools.filter((pool) => pool.mint === mint)
    : []
  const match = ranked.find((pool) => pool.address === best?.address)
  const fallback = match ?? ranked[0]
  const result = quote.status === 'fulfilled' && quote.value.output_mint === mint ? quote.value : undefined
  const authority = result?.authorities[mint] ?? fallback?.authority
  const liquidity = numeric(best?.tvl_usd ?? fallback?.liquidity_usd)
  const volume = numeric(best?.volume_usd ?? fallback?.volume_24h_usd)
  const flags: Rule[] = []
  const scorePolicy = policy.status === 'fulfilled' ? policy.value : undefined
  const controlRules = new Set(['MINT_UNVERIFIED', 'ACTIVE_MINT', 'ACTIVE_FREEZE', 'TOKEN_2022_CONTROLS'])
  // Current swap inputs use canonical SOL or USDC, both with explicit reference roles.
  // Authorities from the selected mint are the only ones reflected in the pool score.
  for (const rule of (result?.rules ?? fallback?.risk.rules ?? [])) {
    if (!controlRules.has(rule.code) || flags.some((existing) => existing.code === rule.code)) continue
    if (rule.code === 'ACTIVE_MINT' && !authority?.mint_authority) continue
    if (rule.code === 'ACTIVE_FREEZE' && !authority?.freeze_authority) continue
    if (rule.code === 'MINT_UNVERIFIED' && authority?.verified) continue
    flags.push(rule)
  }
  if (scorePolicy && (liquidity == null || liquidity < scorePolicy.min_pool_usd)) {
    flags.push({ code: 'THIN_LIQUIDITY', severity: 'WARN', text: liquidity == null
      ? 'Pool depth could not be verified.'
      : `Pool liquidity is below the $${scorePolicy.min_pool_usd.toLocaleString('en-US')} policy floor.` })
  }
  if (scorePolicy && (turnover(volume, liquidity) ?? 0) >= scorePolicy.high_turnover_ratio) {
    flags.push({ code: 'HIGH_TURNOVER', severity: 'WARN', text: `24h volume is at least ${scorePolicy.high_turnover_ratio}× reported liquidity.` })
  }
  const score = authority && scorePolicy
    ? Math.min(100, flags.reduce((total, rule) => total + (rule.severity === 'INFO' ? 0 : (scorePolicy.risk_points[rule.code] ?? 0)), 0))
    : match?.risk.score ?? (!best ? fallback?.risk.score ?? null : null)
  const fallbackDecision = match?.risk.decision ?? (!best ? fallback?.risk.decision : undefined)
  const decision = score == null ? 'UNKNOWN'
    : !(authority && scorePolicy) && fallbackDecision ? fallbackDecision
    : flags.some((rule) => rule.severity === 'BLOCK') ? 'BLOCK'
    : flags.some((rule) => rule.severity === 'WARN') ? 'WARN'
    : 'ALLOW'
  const name = presets.find((p) => p.mint === mint)?.symbol
    ?? (best ? best.name.split(' / ')[best.base_mint === mint ? 0 : 1] : fallback?.name.split(' / ')[0])
    ?? mint.slice(0, 8)
  const errors = ([['CoinGecko pools', market], ['SolGuard controls', quote], ['SolGuard policy', policy]] as const)
    .flatMap(([label, response]) => response.status === 'rejected' ? [`${label} · ${errorText(response.reason)}`] : [])
  if (!authority && !best && !fallback) {
    throw new Error(errors.length ? errors.join('\n') : 'The proxies returned no evidence for this mint.')
  }
  const routedPool = Object.values(result?.evidence ?? {}).find((item) =>
    item.provider === 'CoinGecko Pro' && item.label === 'Routed pool liquidity'
      && item.excerpt?.relationships?.base_token?.data?.id === 'solana_' + mint
      && numeric(item.excerpt.attributes?.price_change_percentage?.h24) != null)
  return {
    mint, name, liquidity, volume, score, decision, authority, flags, errors,
    price: numeric(best && (best.base_mint === mint ? best.base_price_usd : best.quote_price_usd))
      ?? numeric(result?.market_reference_usd) ?? numeric(fallback?.price_usd),
    change: numeric(match?.change_24h_pct ?? fallback?.change_24h_pct)
      ?? numeric(routedPool?.excerpt?.attributes?.price_change_percentage?.h24),
    observed: market.status === 'fulfilled' ? market.value.generated_at
      : result?.observed_at ?? (scoutResult.status === 'fulfilled' ? scoutResult.value.observed_at : null),
  }
}
