# Plan: In-app Splash Screen

> The user asked for this plan to be saved at `_plans/splash-screen.md` inside the project. Step 0 of execution is to copy this plan there — the harness restricts edits in plan mode to this single file, so the project-local copy gets written once plan mode exits.

## Context

The app currently has no in-app branded loading moment. `App.js` returns `null` while fonts load and the Zustand store hydrates from AsyncStorage, so users see a white frame after the native OS splash hands off — visually jarring. Spec `_specs/splash-screen.md` (already on disk, fully reviewed with the user) calls for a calm, branded `SplashScreen` that:

- shows the radiant Jhanna logo + "JHANNA / MEDITATION TIMER" wordmark over the existing cream background,
- plays a soft entrance animation, holds for a minimum of 3 s, then plays a *different* exit animation,
- only navigates to Home once fonts are loaded, the store reports `hydrated === true`, **and** the 3 s floor has elapsed,
- respects `Reduce Motion` (falls back to a plain opacity fade),
- becomes the navigator's `initialRouteName` so it cannot be navigated back to,
- and is preceded by an Expo native splash whose `backgroundColor` matches `#F5E6D3` (today it's `#ffffff`, which is what causes the flash).

`App.js` will stop gating the navigator on `fontsLoaded` / `hydrated`; instead, the navigator mounts immediately and `SplashScreen` observes both flags itself before triggering its exit.

## Files to create / modify

| File | Action |
|---|---|
| `src/screens/SplashScreen.js` | **Create** — the new screen + its `RadiantLogo` SVG subcomponent |
| `src/navigation/AppNavigator.js` | **Modify** — register `Splash` and set as `initialRouteName` |
| `App.js` | **Modify** — drop the `if (!fontsLoaded || !hydrated) return null;` gate; always render the navigator |
| `app.json` | **Modify** — `expo.splash.backgroundColor` → `#F5E6D3` (image stays as-is per the user's answer to the spec's open question) |
| `tests/SplashScreen.test.js` | **Create** — covers the cases listed in the spec's Testing Guidelines |
| `_plans/splash-screen.md` | **Create** (first execution step) — copy of this plan |

## Implementation details

### `src/screens/SplashScreen.js`

Functional component. Single file, no extra utility module — the `RadiantLogo` SVG sub-component lives in this same file (it is splash-only).

**Imports.** Reuse the patterns already in the codebase (see `src/components/CircularTimer.js` and `src/components/StopConfirmModal.js`):

```js
import { useEffect, useRef, useState } from 'react';
import { View, Text, AccessibilityInfo } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Rect } from 'react-native-svg';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, Easing,
} from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import {
  DMSans_300Light, DMSans_400Regular, DMSans_500Medium,
  DMSans_600SemiBold, DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic,
} from '@expo-google-fonts/dm-serif-display';
import useAppStore from '../store/useAppStore';
```

The full DM Sans + DM Serif Display set moves out of `App.js` and into this screen so the splash owns the font gate (`useFonts` returns `[true]` once everything is ready). The mock in `tests/setup.js:27` (`useFonts: () => [true]`) keeps tests passing unchanged.

**`RadiantLogo({ size = 180 })`.** Direct port of the JSX in `_specs/design-assets/Splash Screen.html` lines 28–64 to `react-native-svg`. The math is identical; only the JSX changes:

- `<svg viewBox=...>` → `<Svg viewBox={...} width={size} height={size}>`
- `<line ... />` → `<Line ... />` (props `x1/y1/x2/y2/stroke/strokeWidth/strokeLinecap`)
- `<rect ... />` → `<Rect ... />` (props `x/y/width/height/rx/fill`)
- 36 rays, stroke widths cycling `2.8 / 2 / 1.3` via `i % 3 === 0 ? 2.8 : i % 2 === 0 ? 2 : 1.3`. Color `#A0654A`.

**Animation values (Reanimated, following the `StopConfirmModal.js` pattern):**

```js
const opacity = useSharedValue(0);       // overall content fade
const logoScale = useSharedValue(0.92);  // logo scale (entrance 0.92→1, exit 1→1.04)
const textTranslateY = useSharedValue(8);
const textOpacity = useSharedValue(0);
```

**Reduce-motion detection.** On mount:

```js
const [reduceMotion, setReduceMotion] = useState(false);
useEffect(() => {
  AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
  return () => sub?.remove?.();
}, []);
```

If `reduceMotion === true`, the entrance and exit collapse to a single `opacity` fade — `logoScale` and `textTranslateY` stay constant.

**Animated styles.**

```js
const contentStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
const logoStyle    = useAnimatedStyle(() => ({ transform: [{ scale: logoScale.value }] }));
const textStyle    = useAnimatedStyle(() => ({
  opacity: textOpacity.value,
  transform: [{ translateY: textTranslateY.value }],
}));
```

**Entrance.** Fired once on mount, after the reduce-motion check resolves (use a ref to ensure it only runs once):

- `opacity → 1` over 700 ms, `Easing.out(Easing.cubic)`.
- `logoScale → 1` over 700 ms in parallel.
- `textOpacity → 1` and `textTranslateY → 0` over 600 ms with a 200 ms delay (use `withDelay`) so the text settles after the logo — matches the spec's "soft staggered feel."
- If `reduceMotion`: only animate `opacity` and `textOpacity` to 1; `logoScale` and `textTranslateY` are set instantly to their final values.

**Hold + exit decision.** Three signals must all be true:

1. `MIN_SPLASH_MS` (3000) has elapsed since mount.
2. `fontsLoaded === true`.
3. `hydrated === true` (subscribe to **only** this slice: `useAppStore((s) => s.hydrated)` — matches the spec's "minimize re-renders" note).

Implementation: track signals 1, 2, 3 with state/refs; a single `useEffect` watches all three. When all three are true and the exit hasn't started yet, kick off the exit sequence. The 3 s timer is set once in a mount effect via `setTimeout`, with cleanup on unmount.

**Exit animation.** Different from entrance per spec:

- `opacity → 0` over 500 ms, `Easing.in(Easing.cubic)`.
- `logoScale → 1.04` over 500 ms in parallel (subtle "dissolve outward").
- Text uses no separate translateY on exit — it just fades with the overall `opacity` (no need to slide back).
- Use the completion callback of `withTiming` to fire `navigation.replace('Home')` on the JS thread:

```js
opacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.cubic) }, (finished) => {
  if (finished) runOnJS(navigation.replace)('Home');
});
```

(Add `runOnJS` to the reanimated imports.) If `reduceMotion`, the exit is a pure `opacity → 0` with the same 500 ms timing.

**Layout / JSX.**

```jsx
<SafeAreaView style={{ flex: 1, backgroundColor: '#F5E6D3' }} edges={['top', 'bottom']}>
  <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, contentStyle]}>
    <Animated.View style={logoStyle}>
      <RadiantLogo size={180} />
    </Animated.View>
    <Animated.View style={[{ alignItems: 'center', marginTop: 24 }, textStyle]}>
      <Text style={{
        fontFamily: 'DMSerifDisplay_400Regular',
        fontSize: 36, color: '#A0654A', letterSpacing: 3,
      }}>JHANNA</Text>
      <Text style={{
        fontFamily: 'DMSans_400Regular',
        fontSize: 12, color: '#A0654A', opacity: 0.5,
        letterSpacing: 3, textTransform: 'uppercase', marginTop: 2,
      }}>Meditation Timer</Text>
    </Animated.View>
  </Animated.View>
</SafeAreaView>
```

Match HomeScreen's `bg-cream` background (`#F5E6D3` is the source value; `tailwind.config.js` maps it), but use the literal hex inline here so the splash renders correctly even before NativeWind boots — same defensive approach used in the spec.

The text wrapper `textStyle` (opacity gated to 0 initially) also covers the spec's edge case 49(a): the wordmark stays invisible until the entrance animation runs, which only fires after fonts have loaded — so the user never sees a fallback-font flash on the title.

**Constants at top of file.** `const MIN_SPLASH_MS = 3000;` per the answered open question.

### `src/navigation/AppNavigator.js`

Three changes:

1. Import: `import SplashScreen from '../screens/SplashScreen';`
2. `initialRouteName="Home"` → `initialRouteName="Splash"`.
3. Add `<Stack.Screen name="Splash" component={SplashScreen} />` at the top of the screen list.

The existing `screenOptions={{ headerShown: false, gestureEnabled: false }}` already satisfies the spec's "no back gesture / no header" requirements — no other changes needed.

### `App.js`

- Remove the `useFonts(...)` block and its imports (they move to `SplashScreen.js`).
- Remove `const hydrated = useAppStore((s) => s.hydrated);` and the `if (!fontsLoaded || !hydrated) return null;` guard.
- Keep everything else: `hydrate()` still kicks off in the existing `useEffect` (it can run while the splash plays), `Audio.setAudioModeAsync`, Notifee setup, foreground handler.
- The new render is simply: `<SafeAreaProvider><AppNavigator /><StatusBar style="dark" /></SafeAreaProvider>` returned unconditionally.

This is the deliberate change in `App.js`'s contract that the spec calls out: the navigator now mounts immediately, and the splash screen is what observes the gates.

### `app.json`

In `expo.splash`: change `"backgroundColor": "#ffffff"` to `"backgroundColor": "#F5E6D3"`. Leave `image` and `resizeMode` untouched per the user's answer to spec Open Question #3.

### `tests/SplashScreen.test.js`

`tests/setup.js` already mocks reanimated (`withTiming` returns the target value synchronously, `Easing.in/out/cubic` are no-ops, `runOnJS` will need to be added to the mock — see note below), `expo-font` (`useFonts: () => [true]`), AsyncStorage, and vector-icons — so the test file itself only needs to mock the Zustand store, navigation, and `AccessibilityInfo`.

**Add `runOnJS` to `tests/setup.js`** (small additive change to the existing reanimated mock at `tests/setup.js:10-24`): `runOnJS: (fn) => fn,` so the exit-completion callback fires the wrapped function synchronously in tests. This is the only setup-file change.

**Test cases (matching the spec's Testing Guidelines):**

1. *Renders the logo, wordmark, subtitle.* Use `getByText('JHANNA')` and `getByText('Meditation Timer')`; assert the SVG renders by querying for a test ID on the `<Svg>` element (add `testID="splash-radiant-logo"` to the `Svg` in `SplashScreen.js`).

2. *Does not navigate before 3000 ms.* `jest.useFakeTimers()`, mock store as `{ hydrated: true }`, render, `jest.advanceTimersByTime(2999)`, assert `navigation.replace` not called. (Because the mocked reanimated `withTiming` resolves instantly with its callback, the only thing holding navigation back at this point is the 3 s `setTimeout`.)

3. *Navigates when both gates pass — hydration before timer.* Mock `useAppStore` selector to return `true` from the start; render; advance fake timers by 3000 ms; flush microtasks (`await act(async () => {})`); assert `navigation.replace('Home')` called once.

4. *Navigates when timer fires first, then hydration.* Render with a `useAppStore` mock backed by a mutable variable (start `false`); advance timers 3000 ms; assert *not yet* called; flip the variable to `true` and re-render (or use a state-driven selector mock); assert called.

5. *Back button does not navigate.* This is asserted statically — the test imports `AppNavigator.js`, inspects the `Stack.Screen` for `name="Splash"` doesn't set its own `options.gestureEnabled`, and confirms that exit uses `navigation.replace` (not `push`) via the assertion in test 3 — the call goes through `replace`, never `navigate`/`push`. No real back-button simulation needed.

6. *Reduce-motion smoke test.* Mock `AccessibilityInfo.isReduceMotionEnabled` to resolve `true`; render; assert the screen still renders the logo + wordmark + subtitle (same query as test 1). The animation diff is not directly observable through the testing library because reanimated is fully mocked — this is a "doesn't crash, renders same content" smoke test, which matches the spec's wording.

Patterns to mirror exactly: store mock at `tests/SessionScreen.test.js:21-26`, navigation mock at `tests/SessionScreen.test.js:8-11`. Use `@testing-library/react-native`'s `render` + `act` + `jest.useFakeTimers()`.

## Reuse notes

- **No new utilities needed.** The radiant-logo math is splash-specific; nothing reusable warrants a new file in `src/components/`.
- **The CircularTimer + StopConfirmModal Reanimated patterns** (referenced above) are the templates for `useSharedValue` / `useAnimatedStyle` / `withTiming` usage — no need to invent a new approach.
- **Color palette** is established (Cream `#F5E6D3`, Warm Brown `#A0654A`). Don't re-define them as constants — inline them at the screen level matches the rest of the codebase.
- **`SafeAreaView` from `react-native-safe-area-context` + `edges={['top','bottom']}`** is the pattern from `HomeScreen.js:170` — reuse for the splash so insets stay consistent.

## Verification

After implementation:

1. **`npm test`** — all existing tests pass, the new `SplashScreen.test.js` passes.
2. **`expo start` on a device/simulator** — confirm visually:
   - Cold-start shows cream background continuously from the native splash through the in-app splash to Home (no white flash, no flicker).
   - Logo + wordmark + subtitle fade/scale/slide in over ~800 ms.
   - The splash sits fully visible for at least 3 s even on a fast device.
   - Exit animation is visually different from entrance (logo grows slightly while fading).
   - After exit, Home is reachable; back gesture / hardware back from Home does not return to the splash.
   - Backgrounding the app mid-session and returning does not re-trigger the splash.
3. **Reduce-motion check** (iOS Simulator: *Settings → Accessibility → Motion → Reduce Motion*; Android emulator: *Settings → Accessibility → Remove animations*) — confirm the splash uses a plain fade in and out, still holds for 3 s.
4. **Slow-hydration sanity check** — temporarily add `await new Promise(r => setTimeout(r, 5000));` at the top of `useAppStore.hydrate` (revert before commit) to verify the splash stays held past 3 s until hydration resolves; remove the artificial delay before committing.
5. **`app.json` diff** — confirm `expo.splash.backgroundColor` is `#F5E6D3`; no other splash fields changed.
