import { AppState, Platform } from 'react-native';
import { Audio } from 'expo-av';

// iOS has no foreground service: it freezes an app seconds after the screen locks,
// and may then close it, unless it is playing audio. So a session plays a silent
// track from start to stop. Pauses are included, because a closed app loses the
// session. Playing audio in the background needs UIBackgroundModes in app.json.

let current = null; // { sound, subscription }, one per session

export async function startKeepAlive() {
  if (Platform.OS !== 'ios') return;
  stopKeepAlive();

  const session = { sound: null, subscription: null };
  current = session;
  // A phone call stops the track; make sure it plays again when the user returns.
  session.subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') session.sound?.playAsync().catch(() => {});
  });

  const { sound } = await Audio.Sound.createAsync(require('../../assets/silence.wav'), {
    shouldPlay: true,
    isLooping: true,
  });
  if (current !== session) {
    // The session ended while the track was loading.
    sound.unloadAsync().catch(() => {});
    return;
  }
  session.sound = sound;
}

export function stopKeepAlive() {
  if (!current) return;
  current.subscription.remove();
  current.sound?.unloadAsync().catch(() => {});
  current = null;
}
