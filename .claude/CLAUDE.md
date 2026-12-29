# Meditation Timer App

A personal meditation timer for daily use, mainly on Android. No accounts and no backend: all data stays on the phone. The only download is the guided audio, fetched from this repository's GitHub release on first open.

It should feel calm, warm and minimal. Prefer simplicity over features.

## Never lose sessions
Losing sessions is the one unacceptable bug in this app.

- The history is stored twice: in AsyncStorage and in `meditation-history/history.json` in the document directory (`src/utils/history.js`). Always save through `saveSessions`.
- Merging keeps the saved version of a session. Only the fields in `CHANGEABLE` (`ratings` and `log`) can change afterwards, each with its own time (`ratedAt`, `loggedAt`), and the latest wins. A new field that can change must be added there, or it is lost on the next open.
- The sitting plan and the check-ins are stored the same way, under `checkIns` and in `meditation-history/check-ins.json` (`src/utils/checkInStorage.js`). They are never written together with the sessions.
- Android's backup only includes what `plugins/withHistoryBackup.js` lists. Keep it far below 25 MB, because above that Android stops backing up the app.
- Only sessions added by hand can change their time or length, or be deleted. Merging the two copies never drops an entry, so a deleted session stays in both with `deletedAt`, and changing one deletes it and adds a new one, with its ratings and log. The store keeps them apart in `deletedSessions`, so `sessions` is always safe to show and count.
- Any change that touches saved data or backup needs thorough tests.
- On iPhone, iCloud backs up everything not excluded. The same plugin turns on AsyncStorage's backup, which is off by default, and leaves out the downloaded audio.
- Never uninstall the app from a phone or clear its data, not even to get past an install or signature error.

## Commands
- `npm install`, then `npm test` (Jest, setup in `tests/setup.js`). One file: `npx jest tests/streak.test.js`
- `npx expo run:android --device` builds and installs on a connected phone. Expo Go won't work, because Notifee needs a native build.
- `npx expo run:ios --device` does the same for an iPhone, on a Mac with Xcode.
- `android/` and `ios/` are generated and gitignored. Changes in `plugins/` or to native settings in `app.json` only reach the app once `android/` or `ios/` is regenerated.
- Before `npx expo prebuild --clean`, check `android.package` in `app.json`. `com.anonymous.Jhannamobiledev` and `com.anonymous.Jhannamobile` are two separate apps on the phone, each with its own history, and the command switches the build to whichever id is there.

## Tech Stack
React Native + Expo 54, NativeWind, Zustand, React Navigation (stack), AsyncStorage, expo-av (sound), react-native-svg (icons, timer and charts), react-native-reanimated, Notifee (notifications and Android foreground service), expo-clipboard (the check-in text).

- Import `expo-file-system` from `expo-file-system/legacy`. The default export no longer has `documentDirectory` or the `*Async` helpers.

## Code Style
- Functional components only
- Style with NativeWind classes. Use `StyleSheet.create` only for what they don't cover well, such as shadows and animated layers
- Color names are in `tailwind.config.js`. Cream is the background, terracotta the primary buttons, coral the stop and discard actions, brown and ink the text
- Every text the user sees or hears lives in `src/i18n/en.js` and `src/i18n/es.js`, with the same keys. Never write one in a component
- One file per screen in `src/screens/`, shared components in `src/components/`, logic without UI in `src/utils/`, notifications and session lifecycle in `src/services/`

## Pull requests
- Every PR description uses the headings of `.github/pull_request_template.md`, also when a tool or an agent opens the PR. Lines above the first heading are fine
- "Aim" says in one or two sentences what the PR achieves and why. A check fails while it is empty
- Every change in the PR must serve that aim. Anything else goes in its own PR
- Claude reviews each PR once, when it is opened or stops being a draft (`.github/workflows/claude-review.yml`). Later pushes are not reviewed. A green check means that a review was posted, not that it found nothing. It always fails on a PR that changes that workflow, because Claude can't review those

## Behavior that isn't obvious from the code

### Language
- English and Spanish. The first open asks, before the audio download, starting on the phone's language. It asks until one is chosen, so phones that already had the app are asked once after the update. The globe on Home changes it later
- It is stored alone, under `language`, and must never touch the sessions
- Components read texts with `useStrings()`. Everything else calls `getStrings()` when it needs them, never when the file loads
- Texts with numbers or names in them are whole sentences in each language, not joined pieces
- Spanish speaks as "tú", avoids words that change with the user's gender, and uses 24-hour times and decimal commas
- The guided recordings are not translated. Their instructions are in English

### Sessions
- A session doesn't end by itself. At the end of the set time the bell rings and the timer keeps counting extra time until the user stops it
- Stop pauses and asks: save, discard or continue. From 1 minute of extra time, the user can save with or without it
- Discarding, or stopping during preparation, saves nothing. Otherwise any meditation of 1 second or more is saved
- `duration` is meditation time only, in whole minutes rounded down (27:59 saves as 27), with a minimum of 1

### Sessions added by hand
- "Add a past meditation" on Home is for meditations done without the timer. They count everywhere, streak included, so a past day can join two runs
- They have `manual: true`. `date` is the chosen day, even if the session ended after midnight. `timestamp` is the end time, moved by a millisecond if another session has it
- "Group sitting" starts off, and saves `group: true`. A group sitting also counts as that day's morning or evening sit
- `addedAt` is when it was added, and stays when it is changed. The check-in needs it
- One that hasn't ended yet can't be added. An overlap with another session only warns

### The log of a sit
- The complete screen asks "How was this sit?", all optional: difficulties, equanimity and awareness, mind before, mind after, the day, and a note. Any session in Statistics opens the same form (`SitScreen`), to fill in or change later
- The session is saved first, and every tap then saves onto it. Text fields save when typing pauses, and when the screen or the app closes (`src/hooks/useAutoSave.js`)
- Difficulties and mind words are up to 3, in the order tapped: the first is the main one. "None" stands alone
- The words for the day depend on when the sit started: morning is 4:00 to noon, anything else is evening
- Words are stored as ids from `src/utils/sitLog.js`. Don't rename or reuse one

### Ratings
- Equanimity and awareness, 1–5. 5 is always the "more" end
- They replaced focus, body and metta. Those stay stored and are only shown in "How it felt", in months that have them. Everything else uses the two new ones
- `ratings` only holds the answered questions, and is missing on sessions that were never rated
- For a short time the old ones were 1–10, saved with `outOf: 10`. They stay stored as given and are halved when read, so always read scores through `getScore` (`src/utils/ratings.js`)

### Two-week check-in
- The app has no AI. It writes a text with instructions, counts, every sit with its note and the reflection (`src/utils/checkInText.js`), and the user pastes it into an AI chat, the same one each time. Nothing is sent by the app
- The practice is Vipassana as taught by S.N. Goenka. The instructions keep the AI to that tradition's texts, name the source, and never push for longer sits. Keep those limits in both languages
- The first one is due 14 days after the first logged sit. The next period starts when the last one was copied, so a late one leaves nothing out. A sit added by hand after that copy but dated before it gets its own section in the next text, outside the counts. No notifications: only a dot on Statistics
- Order: reflection, copy, next step. The step (add a minute, stay, go back one) closes it and changes the evening length of the sitting plan. The app then offers to change the saved timer that had the old length
- The sitting plan (morning, evening, group sittings a week) is only for comparing. It never starts or changes a timer by itself
- A sit that starts after midnight and before 4:00 counts as the evening of the day before

### Bells
- The start and end bells are chosen per timer from `src/utils/bells.js`, or "None". Stored names are Spanish (`Aguda`), shown names depend on the language ("Sharp"). Don't rename the stored ones
- The in-app bell plays first. A scheduled notification rings 1.5 seconds later only if it didn't, for example with the screen off (`src/services/sessionService.js`)
- Guided meditations play no bells

### iOS
- There is no foreground service. A silent track plays from start to stop, pauses included, so iOS doesn't freeze or close the app mid-session (`src/services/keepAlive.js`)
- Notification sounds must be WAV under 30 seconds, so `assets/bells/ios/` holds copies. A new bell needs one there and in `plugins/withIosBells.js`
- A modal can't open while another is closing; open it from `onDismiss`
- There is no back button, and taps behind the clock and camera don't reach the app, so `BottomSheet` always leaves space below them that closes it
- The Android clock dialog doesn't exist. "Add a past meditation" shows a time wheel inside the sheet instead
- Xcode 27 needs newer minimum versions in every pod (`plugins/withIosPodTargets.js`) and a scene delegate (`plugins/withIosScenes.js`), or the app doesn't build or closes on opening. Remove the second one when updating to Expo 58, which includes it
- `CFBundleLocalizations` in `app.json` is what lets the app see that the phone is in Spanish
- Jest runs as iOS unless a test sets `Platform.OS`

### Streak
- A day counts if it has at least one saved session, complete or partial
- The current streak stays alive through today until a full calendar day is missed. Then it is 0 until the next session

### Evening reminder
- One notification at 8 PM local time, only on a day without a session and with a streak of 6+ days. Never during a session
- 6–14 days: encouragement. 15+: encouragement and streak reminders alternate daily. The day before 30, 50, 100 or 365: milestone phrase
- It only reads sessions; it must never write them
- The last phrase is stored as its id, such as `streak.2`, which is its position in `reminders`. The scheduled one is replaced when the language changes

### Statistics
- Today only counts in comparisons once it has a session
- Charts share one color pair: brown for the current period (or the fullest month), terracotta for the rest
- Insights are left out when there is too little data
- "How it felt", at the end, opens on the current month's ratings, whichever period is chosen. Its arrows go back to the month of the first rating. Its calendar is the exception to the color pair: one hue from light (1) to dark (5)
- "From all your scores", inside "What stands out", uses every rated session whichever period is chosen, and waits for 5 of them (`src/utils/patterns.js`). Only differences that are big enough for the number of sessions behind them are shown. The rest are folded under "No clear pattern yet", which says "about the same" only when that is sure, and "can't tell yet" otherwise

## Data Model (AsyncStorage)

```json
{
  "language": "es",
  "settings": { "prepSeconds": 60, "meditationTime": 10, "startBell": "Aguda", "endBell": "Grave" },
  "sessionDefaults": { "lastPredefinedId": null, "lastTimerId": "timer-1745654400000", "lastAdded": { "startMinutes": 1170, "duration": 45 } },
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
  "sessions": [
    {
      "date": "2026-04-26", "duration": 10, "timestamp": 1745654400000,
      "ratings": { "equanimity": 4, "awareness": 3 }, "ratedAt": 1745654460000,
      "log": {
        "before": ["agitated"], "difficulties": [{ "id": "restlessness", "did": "anapana" }],
        "after": ["calm"], "context": ["workedALot"], "note": "…"
      },
      "loggedAt": 1745654470000
    }
  ],
  "checkIns": {
    "plan": { "morning": 60, "evening": 17, "group": 1, "changedAt": 1746864000000 },
    "checkIns": [
      {
        "startedAt": 1746860000000, "updatedAt": 1746864000000, "copiedAt": 1746861000000, "closedAt": 1746864000000,
        "reflection": { "balance": "…", "kindness": "…", "sila": "…" },
        "plan": { "morning": 60, "evening": 16, "group": 1 }, "step": "add"
      }
    ]
  },
  "streak": { "current": 5, "longest": 12 }
}
```

`language` is plain text (`es` or `en`), and is missing until one is chosen. `prepSeconds` is in seconds, `meditationTime` and `duration` in minutes. `settings` holds the last custom times, and `lastAdded` the start (minutes from midnight) and length of the last session added by hand.
