import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js'
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  TransactionInstruction,
  clusterApiUrl,
} from '@solana/web3.js'
import bs58 from 'bs58'
import { Buffer } from 'buffer'
import nacl from 'tweetnacl'
import type { Scan } from './data'

export type Network = 'devnet' | 'mainnet-beta'
export type Session = { address: string; encodedAddress: string; token: string }

const identity = { name: 'SolGuard Pocket', uri: 'https://solguard.kkcareer.top' }
const memo = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')

function chain(network: Network) {
  return network === 'devnet' ? 'solana:devnet' : 'solana:mainnet'
}

function rpc(network: Network) {
  const endpoint = network === 'devnet' ? clusterApiUrl(network) : 'https://solana-rpc.publicnode.com'
  return new Connection(endpoint, {
    commitment: 'confirmed',
    disableRetryOnRateLimit: true,
    fetch: async (url, options) => {
      const request = new AbortController()
      const timer = setTimeout(() => request.abort(), 12_000)
      try {
        return await fetch(url, { ...options, signal: request.signal })
      } finally {
        clearTimeout(timer)
      }
    },
  })
}

export function connectWallet(network: Network) {
  return transact(async (wallet) => {
    const auth = await wallet.authorize({ chain: chain(network), identity })
    const account = auth.accounts[0]
    if (!account) throw new Error('The wallet returned no accounts.')
    return {
      address: new PublicKey(Buffer.from(account.address, 'base64')).toBase58(),
      encodedAddress: account.address,
      token: auth.auth_token,
    }
  })
}

export function disconnectWallet(session: Session) {
  return transact((wallet) => wallet.deauthorize({ auth_token: session.token }))
}

export async function getBalance(session: Session, network: Network) {
  return (await rpc(network).getBalance(new PublicKey(session.address))) / LAMPORTS_PER_SOL
}

async function withWallet<T>(
  session: Session,
  network: Network,
  run: (wallet: Parameters<Parameters<typeof transact>[0]>[0]) => Promise<T>,
) {
  return transact(async (wallet) => {
    const auth = await wallet.authorize({ chain: chain(network), identity, auth_token: session.token })
    if (!auth.accounts.some((a) => a.address === session.encodedAddress)) {
      throw new Error('The active wallet account changed. Reconnect to continue.')
    }
    return { signature: await run(wallet), token: auth.auth_token }
  })
}

export function attestationText(scan: Scan | null, address: string, network: Network) {
  const subject = scan
    ? [`Token mint: ${scan.mint}`, `Risk score: ${scan.score ?? 'unavailable'} / 100`, `Observed: ${scan.observed ?? 'unavailable'}`]
    : ['Demo attestation: no token scan selected.']
  return [
    'SolGuard Pocket — Risk Attestation v1',
    `Signer: ${address}`,
    `Network: ${network}`,
    ...subject,
    'The signer acknowledges viewing the available risk evidence.',
  ].join('\n')
}

export function signAttestation(session: Session, network: Network, text: string) {
  const message = new TextEncoder().encode(text)
  return withWallet(session, network, async (wallet) => {
    const [payload] = await wallet.signMessages({ addresses: [session.encodedAddress], payloads: [message] })
    if (!payload || payload.length < 64) throw new Error('The wallet returned an incomplete signature.')
    const signedMessage = payload.subarray(0, payload.length - 64)
    if (signedMessage.length && !Buffer.from(signedMessage).equals(Buffer.from(message))) {
      throw new Error('The signed message differs from the displayed attestation.')
    }
    const signature = payload.subarray(payload.length - 64)
    const signer = new PublicKey(session.address).toBytes()
    if (!nacl.sign.detached.verify(message, signature, signer)) throw new Error('Message signature verification failed.')
    return bs58.encode(signature)
  })
}

export async function signDemo(session: Session, network: Network) {
  const payer = new PublicKey(session.address)
  const { blockhash, lastValidBlockHeight } = await rpc(network).getLatestBlockhash()
  const transaction = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight }).add(
    new TransactionInstruction({
      programId: memo,
      keys: [],
      data: Buffer.from('SolGuard Pocket MWA demo'),
    }),
  )
  const message = transaction.serializeMessage()
  return withWallet(session, network, async (wallet) => {
    const [signed] = await wallet.signTransactions({ transactions: [transaction] })
    if (!signed || !Buffer.from(signed.serializeMessage()).equals(Buffer.from(message))) {
      throw new Error('The wallet returned a different transaction.')
    }
    const signature = signed.signatures.find((entry) => entry.publicKey.equals(payer))?.signature
    if (!signature || !signed.verifySignatures()) throw new Error('Transaction signature verification failed.')
    return bs58.encode(signature)
  })
}
