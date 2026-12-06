# SolGuard Pocket

SolGuard Pocket is an Android app for screening Solana token mints, browsing live CoinGecko trending pools, and signing attestations through Solana Mobile Wallet Adapter.

The ARM64 APK builds and runs on Android 35. The APK release is pending Fake Wallet authorization and signature verification.

- **Scanner** checks on-chain mint and freeze controls and scores the available token and pool evidence against SolGuard policy. It shows price, pool liquidity, 24-hour volume, and 24-hour price change when available.
- **Market radar** combines CoinGecko trending pools with SolGuard annotations. Open any row to scan the base token mint.
- **Seeker wallet** supports devnet and mainnet authorization, SOL balance, signed risk attestations, and a sign-only memo transaction. The app checks both signatures locally. Use Solana Mobile Fake Wallet on an emulator.

## Android build

Use Node.js 22 or later, JDK 17, and the Android SDK. Expo SDK 58 uses the Android 37.0 platform, Build Tools 37.0.0, NDK 27.1.12297006, and CMake 3.22.1. Set `JAVA_HOME` and `ANDROID_HOME` for your installation. The app requires no environment variables. See [the example](.env.example).

```sh
npm ci
npm run typecheck
CI=1 npm run android:prebuild -- --no-install
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The output is `android/app/build/outputs/apk/release/app-release.apk`. This build uses the Expo template's local debug signing configuration and embeds the React Native bundle. Install it with `adb install -r <path-to-apk>` on an ARM64 Seeker or emulator. On the Android 35 Google APIs emulator, install the official [Solana Mobile Fake Wallet APK](https://github.com/solana-mobile/mobile-wallet-adapter/releases/tag/v2.2.1) alongside it.

## How CoinGecko API is used

| Host | Routes | Purpose |
| --- | --- | --- |
| `alpha.kkcareer.top` | `GET /api/pools/trending`, `GET /api/pools/compare?token=<mint>` | CoinGecko Pro trending pools and per-mint pool metrics |
| `solguard.kkcareer.top` | `GET /api/scout`, `GET /api/policy`, `POST /api/swap` | Risk annotations, score weights, mint controls and supporting market evidence |

The quote request is read-only. The app displays holder concentration as unavailable because the existing proxies do not expose it. The risk score covers the controls and market-depth evidence shown in the app.

[Powered by CoinGecko API](https://www.coingecko.com/en/api)

## How Solana Mobile is used

The Android app authorizes the selected cluster through Mobile Wallet Adapter. It reads the connected account's SOL balance over a public cluster RPC and verifies the returned Ed25519 signatures against that account. The demo transaction contains a single memo and stays off-chain.

[Solana Mobile Expo Web3.js Wallet template](https://github.com/solana-mobile/templates/tree/main/mobile/expo-web3js-wallet)

## Emulator verification

The standalone ARM64 build loaded 18 live trending tokens. Opening Blip from the radar returned a 15/100 risk score and live pool metrics. Fake Wallet opened the devnet authorization screen and reported that app identity verification failed. The test stopped before granting wallet access.

<p>
  <img src="docs/screenshots/01-scanner.png" width="215" alt="Token scanner">
  <img src="docs/screenshots/02-market-radar.png" width="215" alt="Live market radar">
  <img src="docs/screenshots/04-token-risk.png" width="215" alt="Blip token risk detail">
</p>
