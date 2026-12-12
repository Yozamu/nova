# Nova Drill Control

App for the **Nova S Pro** table tennis robot: web app (PWA) and Android app, no account, no server.
Fork of [olanga/nova](https://github.com/olanga/nova), rewritten in React + TypeScript; the original
app is kept in [`legacy/`](legacy/) as a reference and as the test oracle for the robot protocol.

- **Web app:** https://yozamu.github.io/nova/ (Chrome or Edge, Android or desktop; installable, works offline)
- **Android app:** APK on the [`latest` release](https://github.com/Yozamu/nova/releases/tag/latest), see [docs/ANDROID.md](docs/ANDROID.md)
- **Try without the robot:** add `?demo` to the address, or turn on _Demo mode_ in the menu

## Features

- Connect over Bluetooth; the Android app reconnects to the last robot by itself (also after a drop)
- Phone-first home: compact session settings, sticky folder chips, a bottom bar with the robot status and
  one-tap "play again"; Android back button and browser back close the open screen instead of leaving
- Factory drills (Basic / Combined / Complex, 3 levels, French names) and your own drills in folders;
  favorites and recent drills; a mini map of each drill (drop points, topspin/backspin)
- Session settings summed up in one line (reps/time switch at hand, ▼/▲ for an exact number of passes), the
  rest in a panel with sliders and a short explanation of each setting; pause, speed, rhythm, spin or
  progression can be pinned as sliders on the home card (Settings > Quick settings); estimated duration on
  every drill
- Reps or time mode, pause between passes, countdown (0–5 s, tap to skip); full-screen run view readable
  from the table, with a big pause button, a one-tap stop button, the pass number and the balls drawn for the pass
- **Training programs**: drills played one after the other with rests in between
- **Intensity** (speed and rhythm ±30 %) during a session, and **table calibration** (height/drop offsets),
  without changing the drills
- Editor: balls folded into one line each, sliders, tap the table to set the drop point, a side view of the
  path, variants, scatter, inactive balls, shuffle, per-level editing, test a ball (or auto test after each
  change) or the whole drill; undo after a delete
- Search across folders with filters (topspin/backspin, side, random); swipe a row right for favorite, left to
  edit; first-launch tips
- History: period selector, training calendar, per day and per drill, weekly goal, streaks, a note and
  feeling per day, CSV export
- Share a drill, a folder or a program with a link or a QR code — the content is inside the link, nothing is
  uploaded
- Import/export CSV (compatible with the original app) and a versioned JSON backup (full or partial); the
  Android app opens `.csv` / `.json` files and share links directly
- French and English, 5 themes (auto follows the phone), beeps, spoken countdown, vibration, screen kept on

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
