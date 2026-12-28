import { Alert } from 'react-native';
import useAppStore from '../store/useAppStore';
import { getStrings } from '../i18n';

// When the planned evening sit goes from `before` to `now` minutes, offers to change the
// saved timer that had the old length too. If several have it, the one used last goes
// first. Without one there is nothing to offer.
export function offerTimerUpdate(before, now) {
  if (before === now || !now) return;
  const { savedTimers, sessionDefaults, updateTimer } = useAppStore.getState();
  const matching = savedTimers.filter((timer) => timer.meditationTime === before);
  const timer = matching.find(({ id }) => id === sessionDefaults.lastTimerId) ?? matching[0];
  if (!timer) return;
  const t = getStrings().plan;
  Alert.alert(t.timerTitle(timer.name, now), t.timerText(before, now), [
    { text: t.timerKeep, style: 'cancel' },
    { text: t.timerUpdate, onPress: () => updateTimer(timer.id, { meditationTime: now }) },
  ]);
}
