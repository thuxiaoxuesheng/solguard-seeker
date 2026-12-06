import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { errorText } from './data'
import type { Scan } from './data'
import { Button, Card, Tag, color, styles } from './ui'
import { attestationText, connectWallet, disconnectWallet, getBalance, signAttestation, signDemo } from './wallet'
import type { Network, Session } from './wallet'

export function WalletScreen({ scan }: { scan: Scan | null }) {
  const [network, setNetwork] = useState<Network>('devnet')
  const [session, setSession] = useState<Session | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [balanceError, setBalanceError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState<{ signature: string; subject: string } | null>(null)
  const [transaction, setTransaction] = useState('')
  const lock = useRef(false)
  const balanceRevision = useRef(0)

  async function run(operation: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await operation()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  async function readBalance(account: Session) {
    const revision = ++balanceRevision.current
    setBalanceError('')
    try {
      const amount = await getBalance(account, network)
      if (revision === balanceRevision.current) setBalance(amount)
    } catch (failure) {
      if (revision === balanceRevision.current) setBalanceError(errorText(failure))
    }
  }

  function connect() {
    void run(async () => {
      const account = await connectWallet(network)
      setSession(account)
      setBalance(null)
      void readBalance(account)
    })
  }

  function disconnect(account: Session) {
    void run(async () => {
      await disconnectWallet(account)
      balanceRevision.current++
      setSession(null)
      setBalance(null)
      setBalanceError('')
      setMessage(null)
      setTransaction('')
    })
  }

  const attestation = session ? attestationText(scan, session.address, network) : ''

  function signMessage(account: Session) {
    void run(async () => {
      const result = await signAttestation(account, network, attestation)
      setSession({ ...account, token: result.token })
      setMessage({ signature: result.signature, subject: scan?.name ?? 'Demo' })
    })
  }

  function signTransaction(account: Session) {
    void run(async () => {
      const result = await signDemo(account, network)
      setSession({ ...account, token: result.token })
      setTransaction(result.signature)
    })
  }

  return <>
    <Text style={styles.largeTitle}>Seeker wallet</Text>
    <Text style={styles.paragraph}>Connect a Solana wallet through Mobile Wallet Adapter.</Text>
    <Card>
      <View style={styles.row}>
        <Text style={[styles.title, { flex: 1 }]}>Wallet session</Text>
        <Tag text={session ? 'CONNECTED' : 'DISCONNECTED'} tint={session ? color.mint : color.sub} />
      </View>
      <View style={styles.wrap}>
        <Button text={network === 'devnet' ? 'Devnet ✓' : 'Devnet'}
          secondary disabled={busy || !!session} onPress={() => setNetwork('devnet')} />
        <Button text={network === 'mainnet-beta' ? 'Mainnet ✓' : 'Mainnet'}
          secondary disabled={busy || !!session} onPress={() => setNetwork('mainnet-beta')} />
      </View>
      {session ? <>
        <Text style={styles.mono} selectable testID="wallet-address">{session.address}</Text>
        <View style={styles.row}>
          <Text style={[styles.amount, { flex: 1 }]} testID="wallet-balance">
            {balance == null ? balanceError ? 'Balance unavailable' : 'Loading SOL…' : `${Number(balance.toFixed(9))} SOL`}
          </Text>
          <Button text="Reload" secondary disabled={busy} onPress={() => void readBalance(session)} />
        </View>
        {!!balanceError && <Text style={styles.error}>{balanceError}</Text>}
        <Button text="Disconnect" secondary disabled={busy} onPress={() => disconnect(session)} />
      </> : <Button text={busy ? 'Connecting…' : 'Connect wallet'} disabled={busy} onPress={connect} testID="connect-wallet" />}
    </Card>
    {session && <Card>
      <Text style={styles.title}>Sign with your wallet</Text>
      <Text style={styles.paragraph}>
        {scan ? `Attestation for ${scan.name} · score ${scan.score ?? 'unavailable'}` : 'Demo attestation · no token scan selected'}
      </Text>
      <Button text="Sign risk attestation" disabled={busy} onPress={() => signMessage(session)} />
      <Button text="Sign demo transaction" secondary disabled={busy} onPress={() => signTransaction(session)} />
      <Text style={styles.small}>The demo signs a memo locally and never submits it to the network.</Text>
      {!!message && <>
        <Tag text="MESSAGE SIGNATURE VERIFIED" />
        <Text style={styles.small}>Signed attestation · {message.subject}</Text>
        <Text style={styles.mono} selectable numberOfLines={2} testID="message-signature">{message.signature}</Text>
      </>}
      {!!transaction && <>
        <Tag text="TRANSACTION SIGNATURE VERIFIED" />
        <Text style={styles.mono} selectable numberOfLines={2} testID="transaction-signature">{transaction}</Text>
      </>}
    </Card>}
    {busy && session && <Text style={styles.paragraph} accessibilityLiveRegion="polite">Waiting for wallet…</Text>}
    {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
  </>
}
