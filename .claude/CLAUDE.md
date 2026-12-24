# Meditation Timer App

## Project Overview
A personal mobile meditation timer app built for daily use. No authentication, no backend — all data stored on-device.

## Tech Stack
- **Framework:** React Native + Expo (managed workflow)
- **Styling:** NativeWind (Tailwind CSS for React Native)
- **State Management:** Zustand
- **Navigation:** React Navigation (stack navigator)
- **Local Storage:** AsyncStorage
- **Audio:** expo-av
- **Charts:** Victory Native
- **Icons:** @expo/vector-icons
- **Animations:** react-native-reanimated + react-native-svg

## Color Palette
| Name       | Hex       | Usage                          |
|------------|-----------|--------------------------------|
| Cream      | `#F5E6D3` | Backgrounds                    |
| Tan/Sand   | `#C8A96E` | Cards, secondary elements      |
| Warm Gold  | `#D4B856` | Accents, progress arcs, chart lines |
| Terracotta | `#E8936A` | Primary buttons, chart bars    |
| Muted Coral| `#D4796A` | Secondary buttons, highlights  |
| Warm Brown | `#A0654A` | Text, icons, outlines          |

## App Screens (4 total)

### 1. Home / Timer Setup
- Streak counter (consecutive days) with flame icon at top
- "Your timers" panel: a tile per saved, named timer (tap to select, pencil to edit or delete) and a "New" button
- "Custom" tile opens a sheet with the preparation and meditation time pickers and the bells: begin once, or save as a named timer
- "Guided" tile opens a sheet with the audio meditations
- Large "Begin" button in terracotta that names the selected timer; the last selected timer is remembered, and with none selected it uses the last custom times
- Small icon to navigate to Statistics screen

### 2. Active Session
- Full-screen, deep warm brown background
- Large circular countdown timer with animated arc (react-native-svg + reanimated)
- Phase label: "Preparation" or "Meditation"
- Bell sound plays at phase transition (prep → meditation) and at session end (expo-av)
- Pause/resume and stop buttons only — no distractions

### 3. Session Complete
- Card showing: checkmark/lotus icon, "Session Complete", duration, date, updated streak
- Two buttons: "Return Home" and "View Statistics"

### 4. Statistics / History
- Header with back arrow and the current streak
- Week / Month / Year tabs (Month first). Each shows the total so far, a comparison, a chart, three stat tiles and up to three written insights
- Charts (react-native-svg) share one color pair: warm brown for the current period (or the fullest month), terracotta for the rest
- Today only counts in comparisons once it has a session
- Insights are worked out in `src/utils/insights.js` from the saved sessions and are left out when there is too little data
- Last three sessions, with "See all" opening the full history grouped by month (`SessionsScreen`)

## Data Model (AsyncStorage)

```json
{
  "settings": {
    "prepTime": 1,
    "meditationTime": 10
  },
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
      "date": "2026-04-26",
      "duration": 10,
      "timestamp": 1745654400000
    }
  ],
  "streak": {
    "current": 5,
    "longest": 12
  }
}
```

Sessions include both fully completed and early-ended (partial) sessions. `duration` always represents meditation time only — preparation time is never counted. A partial session is saved when the user confirms "End Session" via the stop confirmation modal; it is only saved if at least 1 second of meditation has elapsed (i.e. stopping during preparation saves nothing). Durations are rounded down to whole minutes (27:59 saves as 27); sub-minute meditations count as 1 minute.

Losing sessions is the one unacceptable bug in this app, so the history is stored twice: in AsyncStorage and in `meditation-history/history.json` in the document directory (`src/utils/history.js`). Always save through `saveSessions`. Android's backup only includes what `plugins/withHistoryBackup.js` lists; keep it far below 25 MB, because above that Android stops backing up the app.

## Streak Logic
- A day counts if at least one completed or partial session exists for that date
- Streak increments if the user meditated yesterday and today
- Streak resets to 1 if the user missed a full calendar day
- Longest streak updates whenever current streak surpasses it
- Partial sessions (ended early via Stop confirmation) count toward the streak

## Evening Streak Reminder
- One notification at 8 PM local time, only on a day without a session and with a streak of 6+ days
- Phrases and rules: `src/utils/streakReminder.js`; scheduling: `src/services/streakReminderService.js`
- 6–14 days: encouragement. 15+: encouragement and streak reminders alternate daily. The day before 30, 50, 100 or 365: milestone phrase
- Scheduled ahead for the evening after the last session, and replaced or cancelled when sessions change. Never fires during a session
- It only reads sessions; it must never write them

## Audio
- Use two bell sound files: `bell_start.mp3` and `bell_end.mp3`
- Bell plays once when preparation ends and meditation begins
- Bell plays once when meditation ends
- Load sounds with `Audio.Sound.createAsync()` from expo-av

## Code Style
- Functional components only, no classes
- All styling with NativeWind classes (no StyleSheet.create unless NativeWind doesn't cover it)
- Keep each screen in its own file under `src/screens/`
- Zustand store in `src/store/`
- Shared components in `src/components/`
- Navigation config in `src/navigation/`

## File Structure
```
src/
├── components/       # Reusable components (TimePicker, StatCard, etc.)
├── navigation/       # React Navigation stack config
├── screens/          # HomeScreen, SessionScreen, CompleteScreen, StatsScreen
├── store/            # Zustand store (useAppStore.js)
├── assets/           # Bell sound files
└── utils/            # Streak calculation, date helpers
```

## Important Notes
- This is a personal project — no auth, no API, no backend
- All persistence is local via AsyncStorage
- The app should feel calm, warm, and minimal at all times
- Prefer simplicity over features — no overengineering
