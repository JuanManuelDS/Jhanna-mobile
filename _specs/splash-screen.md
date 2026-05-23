# Spec for splash-screen

branch: claude/feature/splash-screen
figma_component (if used): Splash Screen (see `_specs/design-assets/Splash Screen.html`)

## Summary
Add a custom in-app splash screen that shows the Jhanna logo and wordmark when the app launches, before transitioning to the Home screen. The screen must appear with an entrance animation, hold for a minimum amount of time even if the app is fully loaded, then exit with a separate animation before navigating to Home. This replaces the visual experience the user sees after the native OS splash hands off control to React, and gives the app a calm, branded boot moment instead of a blank flash.

The Expo native splash (`app.json` → `expo.splash`) remains responsible for the very first frame while the JS bundle initializes. As soon as React mounts, the native splash is dismissed and this in-app SplashScreen takes over, performs its animation cycle, and then hands control to the Home screen. From the user's perspective the two are visually continuous (same cream background, same warm-brown art), so the handoff should feel seamless.

## Functional Requirements
- A new `SplashScreen` component lives at `src/screens/SplashScreen.js` and is the `initialRouteName` of the stack navigator (replacing `Home` in that slot).
- The screen renders:
  - The radiant logo (SVG: 36 rays around a center plus two horizontal bars — the design lives in `_specs/design-assets/Splash Screen.html`, function `RadiantLogo`). Built with `react-native-svg`. Stroke/fill color `#A0654A` (Warm Brown).
  - The wordmark "JHANNA" in `DMSerifDisplay_400Regular`, 36 sp, color `#A0654A`, letter-spacing 3.
  - The subtitle "MEDITATION TIMER" (rendered uppercase) in `DMSans_400Regular`, 12 sp, color `#A0654A` at 50 % opacity, letter-spacing 3.
  - Background `#F5E6D3` (Cream — matches the existing Home screen so the transition is invisible at the edges).
  - Layout: logo on top, then wordmark, then subtitle, vertically centered, modest gaps between them (see the reference HTML for exact spacing).
- **Entrance animation** (plays once on mount, using `react-native-reanimated`):
  - Whole content fades in from opacity 0 → 1.
  - Logo scales subtly from ~0.92 → 1.0 in parallel with the fade.
  - Text elements slide up a few pixels (translateY: 8 → 0) and fade in slightly after the logo for a soft staggered feel.
  - Total entrance duration ~700–900 ms, gentle easing (e.g. `Easing.out(Easing.cubic)`).
- **Hold phase**: the screen stays fully visible for a minimum total on-screen time of **3000 ms** measured from mount. The 3-second floor applies even if the app is already hydrated/fonts loaded instantly — the user must always see the full branded moment.
- **Exit animation** (different from the entrance):
  - Whole content fades out (opacity 1 → 0).
  - Logo scales slightly up (1.0 → 1.04) as it fades, giving a "dissolving outward" feel rather than reversing the entrance.
  - Background stays solid cream the entire time (no color change), so when Home mounts the user does not perceive a flash.
  - Total exit duration ~500–600 ms.
- Navigation to `Home` happens with `navigation.replace('Home')` (not push) so the splash cannot be returned to via the back gesture/button.
- Before navigating, the splash must wait on **both** conditions:
  1. The minimum 3 s display time has elapsed.
  2. The store has finished hydrating (`useAppStore.hydrated === true`). Today `App.js` blocks rendering until fonts + hydration are ready, so this is effectively already guaranteed by mount — but the splash should still observe `hydrated` defensively so it never races ahead if that gate is relaxed in the future.
- `App.js` should no longer return `null` while waiting for fonts and hydration. Instead, it always mounts the navigator so the SplashScreen can render its own branded loading state. The existing font/hydration gates move into the splash: the splash starts its animation immediately, and only triggers the exit + navigation once fonts are loaded *and* the store is hydrated *and* the 3 s floor has elapsed.
- Update `app.json` so the native Expo splash uses the same cream background `#F5E6D3` (currently `#ffffff`). This prevents a white flash between the native splash and our in-app splash. The native splash image asset (`./assets/splash-icon.png`) is out of scope for this spec — if it does not already match the brand, leave a TODO comment; do not regenerate icons here.

## Figma Design Reference (only if referenced)
- File: `_specs/design-assets/Splash Screen.html` (copied from the design system reference)
- Component name: `SplashScreen` (with `RadiantLogo` subcomponent)
- Key visual constraints:
  - Background: `#F5E6D3`
  - Logo & text color: `#A0654A`
  - `RadiantLogo` size in design: 180 px (`size = 180`). Internal proportions: `innerR = size * 0.26`, `outerR = size * 0.47`, two center bars width `size * 0.34`, height `size * 0.078`, gap `size * 0.055`, corner radius = barH/2. 36 rays, stroke widths cycle `2.8 / 2 / 1.3` based on `i % 3 === 0 ? 2.8 : i % 2 === 0 ? 2 : 1.3`.
  - Wordmark: DM Serif Display 36 sp, letter-spacing 3.
  - Subtitle: DM Sans 12 sp, uppercase, letter-spacing 3, 50 % opacity.

## Possible Edge Cases
- **App opened from background / warm start**: the splash currently only needs to play on a true cold launch. If React Navigation simply re-focuses the app, the SplashScreen should not re-mount. Because the splash is the initial route and the user has already been navigated away to Home, this is automatic — but verify it does not reappear after backgrounding mid-session.
- **Fonts not yet loaded when SplashScreen mounts**: the radiant logo is an SVG and the page background is solid cream, both of which render without fonts. The wordmark / subtitle can momentarily render with a fallback font. Two acceptable options: (a) keep the text hidden (opacity 0) until `fontsLoaded` is true, then fade it in; (b) render text immediately and accept a one-frame fallback. Implementer should choose (a) for a cleaner feel.
- **Hydration takes longer than 3 s** (slow device, large session history): the splash must keep showing the static post-entrance state until hydration finishes — it must not begin the exit animation before `hydrated === true`, even if 3 s have passed. No spinner; just hold on the logo. (In practice this should be sub-second, but the wait must be observed.)
- **Navigating back from Home to splash**: must be impossible. Use `navigation.replace('Home')` and ensure `gestureEnabled: false` (already the stack default).
- **Reduced-motion accessibility**: if the user has "Reduce Motion" enabled at the OS level, the entrance and exit should fall back to a simple opacity fade (no scale/translate). Use `AccessibilityInfo.isReduceMotionEnabled()` to detect this. The 3 s minimum still applies.
- **Status bar**: the existing app uses `<StatusBar style="dark" />`. The cream background on the splash is light, so dark status bar icons remain correct — no change needed.
- **Re-renders during the splash**: `useAppStore` subscriptions should not cause the SplashScreen to flicker. Subscribe only to `hydrated` to minimize re-renders.

## Acceptance Criteria
- Launching the app from a cold start shows the cream splash with the radiant logo and "JHANNA / MEDITATION TIMER" text.
- The logo and text fade/scale/slide in over ~800 ms on launch.
- The splash remains fully visible for at least 3 seconds from the moment `SplashScreen` mounts, even when the app and store hydrate instantly.
- The exit animation is visually distinct from the entrance (e.g. fade + slight scale-up vs. fade + scale-up-from-small + slide), and lasts ~500–600 ms.
- After the exit animation, the app is on the Home screen and there is no way to navigate back to the splash (back gesture / hardware back button does nothing or exits the app from Home, matching today's behavior).
- The handoff from the OS-level Expo splash to the in-app SplashScreen shows no white flash (both backgrounds are `#F5E6D3`).
- The handoff from the in-app SplashScreen to the Home screen shows no flicker (both backgrounds are cream).
- If "Reduce Motion" is enabled, the splash uses a plain opacity fade for entrance and exit, still respecting the 3 s minimum.
- Fonts are loaded before the wordmark is shown (no fallback-font flash on the title).
- `app.json`'s `expo.splash.backgroundColor` is `#F5E6D3`.
- No regressions on Home, Session, Complete, or Stats screens.

## Open Questions
- Should the 3-second floor be configurable (e.g. via a constant at the top of `SplashScreen.js`) or is the hard-coded value fine? Spec assumes a hard-coded `MIN_SPLASH_MS = 3000` constant for now. - response: hardcoded is fine
- Should we add a very subtle ambient animation during the hold phase — e.g. the rays gently breathing in opacity — or keep it perfectly still? Spec defaults to perfectly still; revisit if it feels lifeless. - response: make it still
- The native Expo splash image asset (`./assets/splash-icon.png`) — is it already the radiant logo, or does it need to be regenerated to match? Out of scope here; flagged as a TODO if mismatch is observed. - response: that it's the small app's logo. do nothing about it.

## Testing Guidelines
Create a test file in `./tests/` for the new feature and cover the following cases without going too heavy:
- The SplashScreen renders the logo SVG and the "JHANNA" wordmark and the "MEDITATION TIMER" subtitle.
- A `setTimeout` / fake-timer test verifies that `navigation.replace('Home')` is **not** called before 3000 ms of mount time have elapsed.
- A test verifies that `navigation.replace('Home')` **is** called once both the 3 s timer has fired *and* the store reports `hydrated === true`. Cover two orderings: (a) hydration finishes before 3 s — navigation should still wait for the timer; (b) hydration finishes after 3 s — navigation should fire as soon as hydration resolves.
- A test verifies that pressing the device back button on the SplashScreen does not navigate (or, equivalently, that the splash is mounted with `replace` semantics for its exit).
- A smoke test (snapshot or shallow render) of `SplashScreen` with reduce-motion enabled vs. disabled, confirming the animation config differs but the same content renders.
