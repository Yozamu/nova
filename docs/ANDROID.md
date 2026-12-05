# Android app

## Install

1. On the phone, open https://github.com/Yozamu/nova/releases/tag/latest and download the `.apk`.
2. Open it and allow installs from this source when Android asks.
3. Launch **Nova Drill**, tap _Connect the robot_, allow Bluetooth ("Nearby devices").

Each push to `main` or `rewrite` rebuilds the APK and replaces the `latest` pre-release. A tag `vX.Y.Z` makes a
permanent release.

## Signing (do it once, before relying on updates)

Android only installs an update over an existing app if both are signed with the **same key**.

- Without signing secrets, the CI builds a **debug** APK signed with a throw-away key that changes at every build:
  each update then needs uninstalling the app first, **which erases its data** (export a backup from the menu
  before).
- With the secrets below, the CI builds a **release** APK always signed with your key: updates install in place.

Create a key (PKCS#12, needs `openssl`, available in Git Bash) and store it in the repository secrets:

```bash
openssl req -x509 -newkey rsa:4096 -sha256 -days 10000 -nodes \
  -subj "/CN=Nova Drill" -keyout nova.key -out nova.crt
openssl pkcs12 -export -inkey nova.key -in nova.crt -name nova -out nova.p12   # choose a password
gh secret set ANDROID_KEYSTORE_BASE64 --repo Yozamu/nova < <(base64 -w0 nova.p12)
gh secret set ANDROID_KEYSTORE_PASSWORD --repo Yozamu/nova   # the password chosen above
gh secret set ANDROID_KEY_ALIAS --repo Yozamu/nova --body nova
```

Keep `nova.p12` and its password somewhere safe (not in the repository): losing it means reinstalling the app.

## Notes

- Bluetooth permissions: Android 12+ asks for "Nearby devices" only (no location); Android 11 and older also
  ask for location, which Android requires for Bluetooth scanning there.
- QR codes are read with Google's code scanner (no camera permission). The first use downloads it through
  Google Play; if the app says it is being installed, try again a moment later.
- Share links open the web app. To import one in the Android app, use _Import a drill_ and scan the QR code or
  paste the link.
