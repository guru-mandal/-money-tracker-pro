# Money Tracker

Offline-first personal finance tracker built with React, TypeScript, Vite and Capacitor for Android.

## Features

- Income, expense and loan-disbursement ledger
- Loan schedules with editable EMI dates and amounts, paid/revert tracking
- Bank, cash, wallet and credit-card summaries calculated from transactions
- Custom income and expense categories
- Transaction search, history filters and monthly summaries
- Privacy amount masking and Android PIN / device-authentication app lock
- Local autosave with previous-snapshot recovery
- JSON export/import with validation and restore confirmation
- Optional GitHub Secret Gist backup and restore

## Local development

Requirements: Node.js 22+, Java 21, Android SDK and Android Studio (for local Android builds).

```bash
npm install
npm run lint
npm run build
npx cap sync android
```

Open the `android` directory in Android Studio, or build from a terminal:

```bash
cd android
./gradlew assembleDebug
./gradlew assembleRelease
```

The GitHub Actions workflow builds Debug and Release APK artifacts on pushes to `main` and manual workflow dispatch.

## Data and security notes

- Finance records are stored locally in the app WebView's browser storage. The app lock protects the UI; it does not encrypt the finance ledger itself.
- Android app-lock PIN/recovery hashes and the GitHub token are stored in Android Keystore-backed encrypted preferences. App-lock credentials are device-bound and are not included in JSON/Gist backups.
- Bank, wallet, cash and card balances are derived from ledger entries.
- GitHub Secret Gists are **unlisted, not private or end-to-end encrypted**. Anyone who obtains the Gist URL may be able to read its JSON contents. Do not store highly sensitive data there unless you separately encrypt the backup.
- Browser preview stores backup credentials in browser local storage and is not equivalent to Android encrypted storage.
- Release APKs are unsigned until a release signing keystore and signing configuration are provided. The Debug APK is intended for testing.

## Backup

Use **More → Cloud Backup** to enter a GitHub Personal Access Token (classic) with only the `gist` scope. The app creates an unlisted Secret Gist on first backup and stores its ID on the device. Use **Offline JSON Backup** to export or import a local file.

Always keep a separate copy of important backups. Restore replaces the current ledger and loan records on the device.
