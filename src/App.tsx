import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { PublicKey } from '@solana/web3.js'
import { errorText, loadRadar, numeric, presets, scanMint } from './data'
import type { Radar, Scan } from './data'
import { Attribution, Button, Card, Tag, color, dollars, observed, percent, styles } from './ui'
import { WalletScreen } from './WalletScreen'

type Tab = 'Scanner' | 'Market Radar' | 'Wallet'
const tabs: Tab[] = ['Scanner', 'Market Radar', 'Wallet']

function Scanner({
  mint, setMint, scan, loading, error, onScan,
}: {
  mint: string; setMint: (mint: string) => void; scan: Scan | null
  loading: boolean; error: string; onScan: (mint: string) => void
}) {
  return <>
    <Text style={styles.largeTitle}>{scan ? 'Token risk detail' : 'Token scanner'}</Text>
    <Text style={styles.paragraph}>Inspect a Solana mint for token controls and onchain market depth.</Text>
    <Card>
      <Text style={styles.label}>SOLANA TOKEN MINT</Text>
      <TextInput
        testID="mint-input" accessibilityLabel="Solana token mint" value={mint} onChangeText={setMint}
        placeholder="Paste a mint address" placeholderTextColor={color.sub} autoCorrect={false}
        autoCapitalize="none" returnKeyType="search" onSubmitEditing={() => onScan(mint)}
        style={local.input} selectTextOnFocus
      />
      <View style={styles.wrap}>
        {presets.map((item) => <Button key={item.mint} text={item.symbol} secondary onPress={() => onScan(item.mint)} />)}
      </View>
      <Button text={loading ? 'Scanning…' : 'Scan token'} testID="scan-token" disabled={loading} onPress={() => onScan(mint)} />
    </Card>
    {loading && <ActivityIndicator accessibilityLabel="Loading token evidence" color={color.mint} />}
    {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
    {scan && <RiskDetail scan={scan} />}
    <Attribution />
  </>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={local.metric}>
    <Text style={styles.small}>{label}</Text>
    <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
  </View>
}

function RiskDetail({ scan }: { scan: Scan }) {
  const tint = scan.decision === 'BLOCK' ? color.red : scan.decision === 'WARN' ? color.amber : color.mint
  return <>
    <Card>
      <View style={styles.row}>
        <Text style={[styles.title, local.fill]} numberOfLines={1}>{scan.name}</Text>
        <Tag text={scan.decision} tint={scan.decision === 'UNKNOWN' ? color.sub : tint} />
      </View>
      <Text style={styles.mono} selectable>{scan.mint}</Text>
      <View style={[styles.row, { alignItems: 'baseline' }]}>
        <Text testID="risk-score" style={[local.score, { color: tint }]}>{scan.score ?? '—'}</Text>
        <Text style={styles.paragraph}>/ 100 risk score</Text>
      </View>
      <View style={styles.divider} />
      <View style={local.grid}>
        <Metric label="Token price" value={dollars(scan.price)} />
        <Metric label="Pool liquidity" value={dollars(scan.liquidity, true)} />
        <Metric label="24h pool volume" value={dollars(scan.volume, true)} />
        <Metric label="24h price change" value={percent(scan.change)} />
      </View>
      <Text style={styles.small}>{observed(scan.observed)}</Text>
    </Card>
    <Card>
      <Text style={styles.title}>Risk evidence</Text>
      <Text style={styles.paragraph}>Mint authority · {scan.authority?.verified ? scan.authority.mint_authority ? 'Active' : 'None' : 'Unverified'}</Text>
      <Text style={styles.paragraph}>Freeze authority · {scan.authority?.verified ? scan.authority.freeze_authority ? 'Active' : 'None' : 'Unverified'}</Text>
      <Text style={styles.paragraph}>Holder concentration · Unavailable from the live proxies</Text>
      {scan.flags.map((flag) => <View key={flag.code} style={local.flag}>
        <Tag text={flag.severity} tint={flag.severity === 'BLOCK' ? color.red : flag.severity === 'WARN' ? color.amber : color.sub} />
        <Text style={[styles.paragraph, local.fill]}>{flag.text}</Text>
      </View>)}
      {scan.score != null && !scan.flags.length && <Text style={styles.small}>No flags in the available authority and pool evidence.</Text>}
      {!!scan.errors.length && <Text style={styles.error}>{scan.errors.join('\n')}</Text>}
    </Card>
  </>
}

function RadarScreen({ radar, busy, error, onRefresh, onSelect }: {
  radar: Radar | null; busy: boolean; error: string; onRefresh: () => void; onSelect: (mint: string) => void
}) {
  return <>
    <Text style={styles.largeTitle}>Market radar</Text>
    <Text style={styles.paragraph}>Trending Solana pools by CoinGecko. Tap a token to inspect its risk evidence.</Text>
    <View style={styles.row}>
      <View style={local.fill}>
        {radar && <Tag text={radar.pro ? 'COINGECKO PRO · LIVE' : 'COINGECKO · LIVE'} />}
      </View>
      <Button secondary disabled={busy} text={busy ? 'Loading…' : 'Refresh'} onPress={onRefresh} />
    </View>
    {busy && <ActivityIndicator accessibilityLabel="Loading trending tokens" color={color.mint} />}
    {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
    {radar && <Text style={styles.small}>{radar.rows.length} tokens · {observed(radar.observed)}</Text>}
    {radar && !radar.riskReady && <Text style={styles.small}>SolGuard pool annotations are temporarily unavailable.</Text>}
    {radar?.rows.map((row) => <Pressable
      key={row.address} accessibilityRole="button" accessibilityLabel={`Scan ${row.name}`}
      android_ripple={{ color: color.line }} onPress={() => onSelect(row.base_mint)}
      style={local.radarRow}
    >
      <View style={styles.row}>
        <View style={local.fill}>
          <Text style={styles.title} numberOfLines={1}>{row.name}</Text>
          <Text style={styles.small}>{row.dex} · {dollars(numeric(row.tvl_usd), true)} liquidity</Text>
        </View>
        <Text style={styles.amount}>{dollars(numeric(row.base_price_usd))}</Text>
      </View>
      <View style={styles.wrap}>
        <Tag text={`24H VOL ${dollars(numeric(row.volume_usd), true)}`} tint={color.sub} />
        <Tag text={row.change != null ? percent(row.change) : `TURNOVER ${row.turnover?.toFixed(1) ?? '—'}×`}
          tint={row.change != null && row.change < 0 ? color.red : color.mint} />
        {row.score != null && <Tag text={`RISK ${row.score}/100`} tint={row.score ? color.amber : color.mint} />}
      </View>
    </Pressable>)}
    <Attribution />
  </>
}

function Root() {
  const [tab, setTab] = useState<Tab>('Scanner')
  const [mint, setMint] = useState('')
  const [scan, setScan] = useState<Scan | null>(null)
  const [scanBusy, setScanBusy] = useState(false)
  const [scanError, setScanError] = useState('')
  const [radar, setRadar] = useState<Radar | null>(null)
  const [radarBusy, setRadarBusy] = useState(false)
  const [radarError, setRadarError] = useState('')
  const scanRequest = useRef<AbortController | null>(null)
  const radarRequest = useRef<AbortController | null>(null)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)

  function startScan(input: string) {
    const next = input.trim()
    try {
      if (new PublicKey(next).toBase58() !== next) throw new Error('Invalid mint')
    } catch {
      scanRequest.current?.abort()
      scanRequest.current = null
      setScan(null)
      setScanBusy(false)
      setScanError('Enter a valid Solana mint address.')
      return
    }
    scanRequest.current?.abort()
    const request = new AbortController()
    scanRequest.current = request
    setMint(next)
    setScan(null)
    setScanError('')
    setScanBusy(true)
    const timer = setTimeout(() => request.abort(), 45_000)
    void scanMint(next, request.signal).then((data) => {
      if (scanRequest.current === request) setScan(data)
    }).catch((error) => {
      if (scanRequest.current === request) {
        setScanError(request.signal.aborted ? 'Token scan timed out. Try again.' : errorText(error))
      }
    }).finally(() => {
      clearTimeout(timer)
      if (scanRequest.current === request) {
        scanRequest.current = null
        setScanBusy(false)
      }
    })
  }

  function refreshRadar(fresh: boolean) {
    if (radarRequest.current) return
    const request = new AbortController()
    radarRequest.current = request
    setRadarError('')
    setRadarBusy(true)
    const timer = setTimeout(() => request.abort(), 30_000)
    void loadRadar(request.signal, fresh).then(setRadar).catch((error) => {
      setRadarError(request.signal.aborted ? 'Market radar timed out. Try again.' : errorText(error))
    }).finally(() => {
      clearTimeout(timer)
      if (radarRequest.current === request) {
        radarRequest.current = null
        setRadarBusy(false)
      }
    })
  }

  function changeTab(next: Tab) {
    setTab(next)
    scroll.current?.scrollTo({ y: 0, animated: false })
    if (next === 'Market Radar' && !radar) refreshRadar(false)
  }

  useEffect(() => () => {
    scanRequest.current?.abort()
    radarRequest.current?.abort()
  }, [])

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <View style={styles.mark}><Text style={styles.markText}>S</Text></View>
        <Text style={styles.brand}>SolGuard Pocket</Text>
        <Tag text="SOLANA" />
      </View>
      <ScrollView
        ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {tab === 'Scanner' && <Scanner mint={mint} setMint={setMint} scan={scan} loading={scanBusy} error={scanError} onScan={startScan} />}
        {tab === 'Market Radar' && <RadarScreen radar={radar} busy={radarBusy} error={radarError}
          onRefresh={() => refreshRadar(true)} onSelect={(next) => { changeTab('Scanner'); startScan(next) }} />}
        <View style={tab === 'Wallet' ? local.walletBody : local.hidden}>
          <WalletScreen scan={scan} />
        </View>
      </ScrollView>
      <View style={styles.tabs}>
        {tabs.map((label) => <Pressable
          key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === label }}
          onPress={() => changeTab(label)} style={[styles.tab, { backgroundColor: tab === label ? color.mint : color.card }]}
        >
          <Text style={[styles.tabText, { color: tab === label ? color.bg : color.sub }]}>{label}</Text>
        </Pressable>)}
      </View>
    </SafeAreaView>
  )
}

export default function App() {
  return <SafeAreaProvider><Root /></SafeAreaProvider>
}

const local = StyleSheet.create({
  input: { color: color.ink, backgroundColor: color.bg, borderColor: color.line, borderWidth: 1, borderRadius: 10, padding: 12, fontFamily: 'monospace', fontSize: 13, minHeight: 49 },
  fill: { flex: 1 },
  score: { fontSize: 44, fontWeight: '900', letterSpacing: -2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  metric: { width: '50%', paddingRight: 8 },
  flag: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  radarRow: { ...styles.card, overflow: 'hidden' },
  walletBody: { gap: 14 },
  hidden: { display: 'none' },
})
