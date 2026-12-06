#!/usr/bin/env bash
set -euo pipefail

KEYSTORE_PATH="${1:-release-keystore.jks}"
KEY_ALIAS="${2:-moneytracker}"

if [[ -e "$KEYSTORE_PATH" ]]; then
  echo "Refusing to overwrite existing keystore: $KEYSTORE_PATH" >&2
  exit 1
fi

command -v keytool >/dev/null 2>&1 || {
  echo "keytool was not found. Install a JDK (Java 21 recommended) and retry." >&2
  exit 1
}

echo "Create a strong keystore password and keep it in a password manager."
keytool -genkeypair -v \
  -keystore "$KEYSTORE_PATH" \
  -alias "$KEY_ALIAS" \
  -keyalg RSA -keysize 4096 -validity 10000

echo
echo "Keystore created. Keep this file safe; losing it prevents future updates signed with the same app identity."
echo "Add these GitHub repository Actions secrets (never commit or paste them into chat):"
echo "  ANDROID_KEYSTORE_BASE64 = base64 encoding of this file"
echo "  ANDROID_KEYSTORE_PASSWORD = keystore password"
echo "  ANDROID_KEY_ALIAS = $KEY_ALIAS"
echo "  ANDROID_KEY_PASSWORD = key password"
if base64 --help 2>&1 | grep -q -- '-w'; then
  echo "Linux base64 value:"
  base64 -w 0 "$KEYSTORE_PATH"
else
  echo "PowerShell base64 value:"
  echo "[Convert]::ToBase64String([IO.File]::ReadAllBytes('$KEYSTORE_PATH'))"
fi
