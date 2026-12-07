# Physical Android Device Test Checklist

Use a real Android phone after installing the latest Debug APK from GitHub Actions. Emulator success does not replace this checklist.

## Before installing
- Export a JSON backup from the currently installed app.
- Confirm the backup file exists and can be opened as JSON.
- Do not clear app data or uninstall the old app before the backup is safely stored.
- Install the new APK over the existing app to verify the in-place plaintext-to-encrypted migration.

## Required checks
- [ ] App opens and existing transactions, loans, EMI statuses and custom categories are still present.
- [ ] Close and reopen the app; verify data persists.
- [ ] Add an income and expense, restart, and verify both remain.
- [ ] Open More → Custom Categories; edit a name/icon, restart, and verify it persists.
- [ ] Delete a custom category and confirm historical transactions still show their original category label.
- [ ] Lock/unlock with PIN, fingerprint/biometric and Android device credential where supported.
- [ ] Turn on Airplane mode; add/edit transactions and verify all core finance features still work.
- [ ] Export a JSON backup, then restore it and verify transaction/loan/category counts.
- [ ] If GitHub Gist backup is configured, upload and restore a test snapshot.
- [ ] Force-stop and relaunch while offline; verify the ledger opens normally.
- [ ] Check Android Settings → Apps → Money Tracker → Storage; app data remains available after ordinary app restart/update.

## Release-signing verification
- [ ] Configure the four GitHub Actions signing secrets.
- [ ] Confirm the workflow uploads MoneyTracker-release-signed-apk.
- [ ] Verify the APK certificate with apksigner verify --print-certs app-release.apk.
- [ ] Install the signed Release APK and verify it opens and retains data on app update.

## Report a failure
Record Android version, device model, workflow run URL, exact steps, and a screenshot or sanitized Logcat excerpt. Never share PINs, GitHub tokens, keystore files or passwords.