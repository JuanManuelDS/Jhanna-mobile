import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { AndroidNotificationSetting } from '@notifee/react-native';
import { getStrings } from '../i18n';
import { logBellEvent } from '../utils/bellLog';

const ALARM_PROMPT_KEY = 'reliabilityAlarmPromptShown';
const BATTERY_PROMPT_KEY = 'reliabilityBatteryPromptShown';

async function wasPromptShown(key) {
  try {
    return (await AsyncStorage.getItem(key)) === '1';
  } catch (e) {
    return false;
  }
}

async function markPromptShown(key) {
  try {
    await AsyncStorage.setItem(key, '1');
  } catch (e) {
    // ignore
  }
}

async function checkExactAlarm() {
  const settings = await notifee.getNotificationSettings();
  const alarmEnabled = settings.android?.alarm === AndroidNotificationSetting.ENABLED;
  logBellEvent('alarmPermissionState', { alarmEnabled });
  if (alarmEnabled) return;

  if (await wasPromptShown(ALARM_PROMPT_KEY)) return;
  await markPromptShown(ALARM_PROMPT_KEY);

  const t = getStrings().permissions;
  Alert.alert(
    t.alarmsTitle,
    t.alarmsText,
    [
      { text: t.notNow, style: 'cancel' },
      { text: t.openSettings, onPress: () => notifee.openAlarmPermissionSettings().catch(() => {}) },
    ]
  );
}

async function checkBatteryOptimization() {
  const info = await notifee.getPowerManagerInfo();
  logBellEvent('batteryOptimizationState', info);
  if (!info?.batteryOptimizationEnabled) return;

  if (await wasPromptShown(BATTERY_PROMPT_KEY)) return;
  await markPromptShown(BATTERY_PROMPT_KEY);

  const t = getStrings().permissions;
  Alert.alert(
    t.batteryTitle,
    t.batteryText,
    [
      { text: t.notNow, style: 'cancel' },
      { text: t.openSettings, onPress: () => notifee.openPowerManagerSettings().catch(() => {}) },
    ]
  );
}

export async function runReliabilityChecks() {
  if (Platform.OS !== 'android') return;
  await checkExactAlarm().catch((e) => logBellEvent('alarmPermissionCheckFailed', String(e)));
  await checkBatteryOptimization().catch((e) => logBellEvent('batteryOptimizationCheckFailed', String(e)));
}
