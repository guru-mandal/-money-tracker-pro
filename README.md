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
- Android finance ledger encrypted with AES-256-GCM using an Android Keystore key
- Custom category edit/delete management
- JSON export/import with validation and restore confirmation
- Optional GitHub Secret Gist backup and restore

## Local development

Requirements: Node.js 22+, Java 21, Android SDK and Android Studio (for local Android builds).

```bash
npm install
npm run lint
npm run test
npm run build
npx cap sync android
```

Open the `android` directory in Android Studio, or build from a terminal:

```bash
cd android
./gradlew assembleDebug
./gradlew assembleRelease
```

The GitHub Actions workflow type-checks, runs finance unit tests, builds Debug/Release APKs, and runs Android emulator instrumentation tests. A signed Release APK is produced only when the four signing secrets below are configured; otherwise the workflow labels the Release artifact as unsigned.

## Data and security notes

- On Android, the finance ledger is encrypted with AES-256-GCM. The encryption key is generated and kept in Android Keystore; only ciphertext is stored in WebView local storage. Existing plaintext app data is migrated automatically on first launch after this upgrade.
- The Android encryption key is device-bound. Clearing app data or uninstalling the app can permanently remove the key. Export a JSON backup before device migration, app reset or uninstall. If the key is unavailable, the app fails closed and does not overwrite the saved ciphertext.
- Browser preview does not have Android Keystore and continues to use browser local storage; do not use browser preview as secure production storage.
- Android app-lock PIN/recovery hashes and the GitHub token are stored in Android Keystore-backed encrypted preferences. App-lock credentials are device-bound and are not included in JSON/Gist backups.
- Bank, wallet, cash and card balances are derived from ledger entries.
- GitHub Secret Gists are **unlisted, not private or end-to-end encrypted**. Anyone who obtains the Gist URL may be able to read its JSON contents. Do not store highly sensitive data there unless you separately encrypt the backup.
- Browser preview stores backup credentials in browser local storage and is not equivalent to Android encrypted storage.
- The Debug APK is for testing. To produce an installable signed Release APK, generate a release keystore locally with bash scripts/generate-release-keystore.sh, then add these repository Actions secrets: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD. Never commit or send the keystore/passwords in chat. Keep a secure offline copy of the keystore; losing it prevents signing future app updates with the same identity.

## Backup

Use **More → Cloud Backup** to enter a GitHub Personal Access Token (classic) with only the `gist` scope. The app creates an unlisted Secret Gist on first backup and stores its ID on the device. Use **Offline JSON Backup** to export or import a local file.

Always keep a separate copy of important backups. Restore replaces the current ledger and loan records on the device.

## Android device test

See docs/ANDROID_DEVICE_TEST_CHECKLIST.md for physical-device validation steps. Emulator instrumentation tests run in GitHub Actions, but a real phone still needs install/upgrade, offline, biometric, backup and migration smoke tests.

## Automated tests

npm run test runs finance calculation and EMI date unit tests. Android instrumentation tests verify Android Keystore AES-GCM round-trip/tamper rejection and that MainActivity launches in an Android emulator.


Backup format v2.0 stores a complete portable snapshot and supports legacy JSON restore formats.
