// Tracks whether the in-app (expo-av) bell has confirmed playback for the
// current session, so the OS backup notification knows whether it's safe
// to cancel itself or whether it must ring as the fail-open backup.

const played = {
  'bell-prep': false,
  'bell-end': false,
};

export function resetBells() {
  played['bell-prep'] = false;
  played['bell-end'] = false;
}

export function markInAppBellPlayed(id) {
  if (id in played) played[id] = true;
}

export function unmarkInAppBellPlayed(id) {
  if (id in played) played[id] = false;
}

export function wasInAppBellPlayed(id) {
  return !!played[id];
}
