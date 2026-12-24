# Meditation Timer App

A personal meditation timer for daily use, mainly on Android. No accounts and no backend: all data stays on the phone. The only download is the guided audio, fetched from this repository's GitHub release on first open.

It should feel calm, warm and minimal. Prefer simplicity over features.

## Never lose sessions
Losing sessions is the one unacceptable bug in this app.

- The history is stored twice: in AsyncStorage and in `meditation-history/history.json` in the document directory (`src/utils/history.js`). Always save through `saveSessions`.
- Android's backup only includes what `plugins/withHistoryBackup.js` lists. Keep it far below 25 MB, because above that Android stops backing up the app.
- Any change that touches saved data or backup needs thorough tests.
- On iPhone, iCloud backs up everything not excluded. The same plugin turns on AsyncStorage's backup, which is off by default, and leaves out the downloaded audio.
- Never uninstall the app from a phone or clear its data, not even to get past an install or signature error.

## Commands
- `npm install`, then `npm test` (Jest, setup in `tests/setup.js`). One file: `npx jest tests/streak.test.js`
- `npx expo run:android --device` builds and installs on a connected phone. Expo Go won't work, because Notifee needs a native build.
- `npx expo run:ios --device` does the same for an iPhone, on a Mac with Xcode.
- `android/` and `ios/` are generated and gitignored. Changes in `plugins/` or to native settings in `app.json` only reach the app once `android/` is regenerated.
- Before `npx expo prebuild --clean`, check `android.package` in `app.json`. `com.anonymous.Jhannamobiledev` and `com.anonymous.Jhannamobile` are two separate apps on the phone, each with its own history, and the command switches the build to whichever id is there.

## Tech Stack
React Native + Expo 54, NativeWind, Zustand, React Navigation (stack), AsyncStorage, expo-av (sound), react-native-svg (icons, timer and charts), react-native-reanimated, Notifee (notifications and Android foreground service).

- Import `expo-file-system` from `expo-file-system/legacy`. The default export no longer has `documentDirectory` or the `*Async` helpers.

## Code Style
- Functional components only
- Style with NativeWind classes. Use `StyleSheet.create` only for what they don't cover well, such as shadows and animated layers
- Color names are in `tailwind.config.js`. Cream is the background, terracotta the primary buttons, coral the stop and discard actions, brown and ink the text
- One file per screen in `src/screens/`, shared components in `src/components/`, logic without UI in `src/utils/`, notifications and session lifecycle in `src/services/`

## Behavior that isn't obvious from the code

### Sessions
- A session doesn't end by itself. At the end of the set time the bell rings and the timer keeps counting extra time until the user stops it
- Stop pauses and asks: save, discard or continue. From 1 minute of extra time, the user can save with or without it
- Discarding, or stopping during preparation, saves nothing. Otherwise any meditation of 1 second or more is saved
- `duration` is meditation time only, in whole minutes rounded down (27:59 saves as 27), with a minimum of 1

### Bells
- The start and end bells are chosen per timer from `src/utils/bells.js`, or "None". Stored names are Spanish (`Aguda`), shown names are English ("Sharp"). Don't rename the stored ones
- The in-app bell plays first. A scheduled notification rings 1.5 seconds later only if it didn't, for example with the screen off (`src/services/sessionService.js`)
- Guided meditations play no bells

### iOS
- There is no foreground service. A silent track plays from start to stop, pauses included, so iOS doesn't freeze or close the app mid-session (`src/services/keepAlive.js`)
- Notification sounds must be WAV under 30 seconds, so `assets/bells/ios/` holds copies. A new bell needs one there and in `plugins/withIosBells.js`
- A modal can't open while another is closing; open it from `onDismiss`
- Jest runs as iOS unless a test sets `Platform.OS`

### Streak
- A day counts if it has at least one saved session, complete or partial
- The current streak stays alive through today until a full calendar day is missed. Then it is 0 until the next session

### Evening reminder
- One notification at 8 PM local time, only on a day without a session and with a streak of 6+ days. Never during a session
- 6–14 days: encouragement. 15+: encouragement and streak reminders alternate daily. The day before 30, 50, 100 or 365: milestone phrase
- It only reads sessions; it must never write them

### Statistics
- Today only counts in comparisons once it has a session
- Charts share one color pair: brown for the current period (or the fullest month), terracotta for the rest
- Insights are left out when there is too little data

## Data Model (AsyncStorage)

```json
{
  "settings": { "prepSeconds": 60, "meditationTime": 10, "startBell": "Aguda", "endBell": "Grave" },
  "sessionDefaults": { "lastPredefinedId": null, "lastTimerId": "timer-1745654400000" },
  "savedTimers": [
    {
      "id": "timer-1745654400000",
      "name": "Morning",
      "prepSeconds": 60,
      "meditationTime": 60,
      "startBell": "Aguda",
      "endBell": "Grave"
    }
  ],
  "sessions": [{ "date": "2026-04-26", "duration": 10, "timestamp": 1745654400000 }],
  "streak": { "current": 5, "longest": 12 }
}
```

`prepSeconds` is in seconds, `meditationTime` and `duration` in minutes. `settings` holds the last custom times.
