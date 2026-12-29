import { useEffect, useRef } from 'react';
import { Audio } from 'expo-av';
import { Vibration } from 'react-native';
import { getBellModule, NONE_BELL } from '../utils/bells';
import { markInAppBellPlayed } from '../services/bellRegistry';
import { cancelBackupBell } from '../services/notifeeService';
import { logBellEvent } from '../utils/bellLog';

const LOAD_WAIT_MS = 2000;

function useBellSlot(bellName) {
  const soundRef = useRef(null);
  const loadPromiseRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    let loadedSound = null;

    const mod = getBellModule(bellName);
    const loadPromise = mod
      ? Audio.Sound.createAsync(mod)
          .then(({ sound }) => {
            if (!mounted) {
              sound.unloadAsync().catch(() => {});
              return null;
            }
            loadedSound = sound;
            soundRef.current = sound;
            return sound;
          })
          .catch((e) => {
            console.warn('bell failed to load:', bellName, e);
            logBellEvent('bellLoadFailed', { bellName, error: String(e) });
            return null;
          })
      : Promise.resolve(null);

    loadPromiseRef.current = loadPromise;

    return () => {
      mounted = false;
      const target = loadedSound ?? soundRef.current;
      if (target) target.unloadAsync().catch(() => {});
      soundRef.current = null;
      loadPromiseRef.current = null;
    };
  }, [bellName]);

  return { soundRef, loadPromiseRef, mod: getBellModule(bellName) };
}

// Verifies the cached sound is still loaded (the OS can reclaim players in
// the background); reloads from the module if needed.
async function ensureLoaded(slot) {
  if (slot.soundRef.current) {
    try {
      const status = await slot.soundRef.current.getStatusAsync();
      if (status.isLoaded) return slot.soundRef.current;
    } catch (e) {
      // fall through to reload
    }
  }

  if (slot.loadPromiseRef.current) {
    const waited = await Promise.race([
      slot.loadPromiseRef.current,
      new Promise((resolve) => setTimeout(() => resolve(null), LOAD_WAIT_MS)),
    ]);
    if (waited) return waited;
  }

  if (!slot.mod) return null;
  try {
    const { sound } = await Audio.Sound.createAsync(slot.mod);
    slot.soundRef.current = sound;
    return sound;
  } catch (e) {
    console.warn('bell reload failed:', e);
    logBellEvent('bellReloadFailed', String(e));
    return null;
  }
}

function confirmPlayed(notifId) {
  markInAppBellPlayed(notifId);
  cancelBackupBell(notifId);
}

async function playBell({ slot, bellName, notifId, label }) {
  if (bellName === NONE_BELL) return;

  const sound = await ensureLoaded(slot);
  if (!sound) {
    logBellEvent('bellPlayFailed', { notifId, reason: 'no sound available' });
    Vibration.vibrate();
    return;
  }

  try {
    await sound.replayAsync();
    confirmPlayed(notifId);
    logBellEvent('bellPlayed', { notifId, label });
    return;
  } catch (e) {
    console.warn(`${label} bell replay failed, retrying:`, e);
  }

  // One retry on the same player, then a last-resort fresh player.
  try {
    await sound.replayAsync();
    confirmPlayed(notifId);
    logBellEvent('bellPlayed', { notifId, label, retried: true });
    return;
  } catch (e) {
    // fall through to fresh player
  }

  try {
    const { sound: fresh } = await Audio.Sound.createAsync(slot.mod, { shouldPlay: true });
    slot.soundRef.current = fresh;
    confirmPlayed(notifId);
    logBellEvent('bellPlayed', { notifId, label, freshPlayer: true });
  } catch (e) {
    console.warn(`${label} bell fully failed:`, e);
    logBellEvent('bellPlayFailed', { notifId, error: String(e) });
    Vibration.vibrate();
  }
}

export function useBells({ startBell, endBell } = {}) {
  const startSlot = useBellSlot(startBell);
  const endSlot = useBellSlot(endBell);

  const playStartBell = () =>
    playBell({ slot: startSlot, bellName: startBell, notifId: 'bell-prep', label: 'start' });

  const playEndBell = () =>
    playBell({ slot: endSlot, bellName: endBell, notifId: 'bell-end', label: 'end' });

  return { playStartBell, playEndBell };
}

let currentPreviewSound = null;

export async function stopBellPreview() {
  const sound = currentPreviewSound;
  if (!sound) return;
  currentPreviewSound = null;
  try {
    await sound.stopAsync();
  } catch (e) {
    // ignore — sound may already be stopped/unloaded
  }
  sound.unloadAsync().catch(() => {});
}

export async function playBellPreview(name) {
  await stopBellPreview();
  if (name === NONE_BELL) return;
  const mod = getBellModule(name);
  if (!mod) return;
  let sound;
  try {
    const created = await Audio.Sound.createAsync(mod, { shouldPlay: true });
    sound = created.sound;
    currentPreviewSound = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.didJustFinish) {
        if (currentPreviewSound === sound) currentPreviewSound = null;
        sound.unloadAsync().catch(() => {});
      }
    });
  } catch (e) {
    console.warn('playBellPreview failed:', name, e);
    if (sound) {
      if (currentPreviewSound === sound) currentPreviewSound = null;
      sound.unloadAsync().catch(() => {});
    }
  }
}
