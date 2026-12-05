# Nova Drill Control

App for the **Nova S Pro** table tennis robot: web app (PWA) and Android app, no account, no server.
Fork of [olanga/nova](https://github.com/olanga/nova), rewritten in React + TypeScript; the original
app is kept in [`legacy/`](legacy/) as a reference and as the test oracle for the robot protocol.

- **Web app:** https://yozamu.github.io/nova/ (Chrome or Edge, Android or desktop; installable, works offline)
- **Android app:** APK on the [`latest` release](https://github.com/Yozamu/nova/releases/tag/latest), see [docs/ANDROID.md](docs/ANDROID.md)
- **Try without the robot:** add `?demo` to the address, or turn on _Demo mode_ in the menu

## Features

- Connect over Bluetooth; the Android app reconnects to the last robot by itself (also after a drop)
- Factory drills (Basic / Combined / Complex, 3 levels) and your own drills in folders you can add and rename
- Reps or time mode, pause between passes, countdown (0–5 s, tap to skip), pause/resume/stop
- Editor: speed, spin (capped by speed), top/back, height, drop, balls per minute, reps; variants drawn at
  random, scatter of the drop point, inactive balls, shuffle, per-level editing, test a ball or the whole drill
- History of every drill played, totals per day / 7 days / 30 days, 14-day chart, session summary
- Share a drill with a link or a QR code — the drill is inside the link, nothing is uploaded
- Import/export CSV (compatible with the original app) and a versioned JSON backup (full or partial)
- French and English, 4 themes, beeps, spoken countdown, vibration, screen kept on during a drill

## Development

```bash
npm install
npm run dev        # http://localhost:5173 (?demo for the simulated robot)
npm test           # unit + differential tests against legacy/
npm run lint && npm run typecheck
npm run build      # web build (BASE_PATH=/nova/ for GitHub Pages)
```

Android: `CAPACITOR=1 npm run build && npx cap sync android`, then open `android/` in Android Studio, or let the
CI build the APK.

### Layout

| Folder                              | Content                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/protocol`                      | Robot protocol: handshake, packets, physics. No DOM, no React.                                         |
| `src/ble`                           | Bluetooth link (Capacitor BLE: native on Android, Web Bluetooth in the browser), simulator, connection |
| `src/domain`                        | Drill model, factory drills, runner, library, CSV, share links, history                                |
| `src/storage`                       | IndexedDB storage and the JSON backup format (versioned sections + migrations)                         |
| `src/platform`                      | Everything that differs between browser and Android (files, share, wake lock, speech, QR)              |
| `src/app`, `src/features`, `src/ui` | State (Zustand) and screens                                                                            |
| `legacy/`                           | The original app, used by the differential tests                                                       |

### Safety net for the robot protocol

`*.legacy.test.ts` files import the original code from `legacy/` and require **identical bytes**: MD5 and
handshake answers, every factory drill at every level, 5 000 random balls, 300 random drills with shuffle,
variants and scatter (same random draws), and the CSV importer.

## Credits

Original app and protocol work: [olanga/nova](https://github.com/olanga/nova). The original repository has no
license; ask its author before redistributing a modified version.
