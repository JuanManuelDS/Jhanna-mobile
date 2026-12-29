import { Platform } from 'react-native';
import notifee, {
  AlarmType,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  TriggerType,
  EventType,
} from '@notifee/react-native';
import { getStrings } from '../i18n';
import { wasInAppBellPlayed } from './bellRegistry';
import { logBellEvent } from '../utils/bellLog';

const FG_CHANNEL_ID = 'meditation-session';
const SESSION_NOTIF_ID = 'meditation-session';
const REMINDER_CHANNEL_ID = 'streak-reminder';
const REMINDER_NOTIF_ID = 'streak-reminder';

// Maps bell name (from bells.js) to its sound filename, without extension: in res/raw
// on Android, and a .wav in the app bundle on iOS (plugins/withIosBells.js)
const BELL_SOUND_MAP = {
  Aguda: 'aguda',
  Grave: 'grave',
  Larga: 'larga',
  Media: 'media',
  Suave: 'suave',
};

function bellChannelId(bellName) {
  return `bell-${bellName.toLowerCase()}`;
}

// Calling it again only renames the channels, which Android shows in its settings.
export async function setupChannels() {
  const t = getStrings();
  // Silent low-importance channel for the sticky session notification
  await notifee.createChannel({
    id: FG_CHANNEL_ID,
    name: t.notifications.sessionChannel,
    importance: AndroidImportance.LOW,
    vibration: false,
    sound: '',
  });

  await notifee.createChannel({
    id: REMINDER_CHANNEL_ID,
    name: t.notifications.reminderChannel,
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
  });

  // High-importance bell channel for each sound (custom sound, bypass DND)
  for (const [name, sound] of Object.entries(BELL_SOUND_MAP)) {
    await notifee.createChannel({
      id: bellChannelId(name),
      name: t.notifications.bellChannel(t.bells[name]),
      importance: AndroidImportance.HIGH,
      sound,
      vibration: true,
      bypassDnd: true,
    });
  }
}

export async function requestPermission() {
  return notifee.requestPermission();
}

async function displaySessionNotification(body) {
  // Only Android's foreground service needs it. On iOS it would pop up as a banner
  // on every start, pause and resume.
  if (Platform.OS !== 'android') return;
  await notifee.displayNotification({
    id: SESSION_NOTIF_ID,
    title: 'Jhanna',
    body,
    android: {
      channelId: FG_CHANNEL_ID,
      asForegroundService: true,
      ongoing: true,
      autoCancel: false,
      smallIcon: 'ic_launcher',
      pressAction: { id: 'default', launchActivity: 'default' },
      visibility: AndroidVisibility.PUBLIC,
    },
  });
}

export function startForegroundSession(body) {
  return displaySessionNotification(body);
}

export function updateForegroundSession(body) {
  return displaySessionNotification(body);
}

export async function scheduleBell({ notifId, title, body, timestamp, bellName }) {
  const channelId = bellChannelId(bellName);
  await notifee.createTriggerNotification(
    {
      id: notifId,
      title,
      body,
      android: {
        channelId,
        smallIcon: 'ic_launcher',
        pressAction: { id: 'default', launchActivity: 'default' },
        autoCancel: true,
      },
      ios: { sound: `${BELL_SOUND_MAP[bellName]}.wav` },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp,
      alarmManager: { allowWhileIdle: true },
    }
  );
}

export function cancelTriggerNotification(id) {
  return notifee.cancelTriggerNotification(id).catch(() => {});
}

// Call when the in-app bell has played. Android silences the backup as it arrives
// (handleBellDelivered); iOS doesn't run our code then, so it is cancelled ahead.
export function cancelBackupBell(id) {
  if (Platform.OS !== 'ios') return Promise.resolve();
  return cancelTriggerNotification(id);
}

export function cancelNotification(id) {
  return notifee.cancelNotification(id).catch(() => {});
}

// Replaces any reminder already scheduled, so there is never more than one.
export async function scheduleStreakReminder({ body, timestamp }) {
  // Notifee silently drops an exact alarm when Android doesn't allow them, so
  // fall back to one that may come a little late.
  const settings = await notifee.getNotificationSettings();
  const exact = settings.android?.alarm === AndroidNotificationSetting.ENABLED;
  await notifee.createTriggerNotification(
    {
      id: REMINDER_NOTIF_ID,
      title: 'Jhanna',
      body,
      android: {
        channelId: REMINDER_CHANNEL_ID,
        smallIcon: 'ic_launcher',
        pressAction: { id: 'default', launchActivity: 'default' },
        autoCancel: true,
      },
      ios: { sound: 'default' },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp,
      alarmManager: {
        type: exact ? AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE : AlarmType.SET_AND_ALLOW_WHILE_IDLE,
      },
    }
  );
}

export function cancelStreakReminder() {
  return cancelTriggerNotification(REMINDER_NOTIF_ID);
}

// Removes a reminder that is already showing.
export function dismissStreakReminder() {
  return notifee.cancelDisplayedNotification(REMINDER_NOTIF_ID).catch(() => {});
}

export async function stopForeground() {
  await notifee.stopForegroundService().catch(() => {});
  await notifee.cancelNotification(SESSION_NOTIF_ID).catch(() => {});
}

export function getPowerManagerInfo() {
  return notifee.getPowerManagerInfo();
}

export function openPowerManagerSettings() {
  return notifee.openPowerManagerSettings();
}

// Called on DELIVERED for a bell notification, from both the foreground and
// background event handlers. Fail-open: only cancel the OS backup bell if the
// in-app bell has confirmed it played; otherwise let the OS sound ring so a
// bell is never silently missed (a rare, brief double-ring is preferred over
// a missed bell).
export function handleBellDelivered(notifId) {
  const inAppPlayed = wasInAppBellPlayed(notifId);
  logBellEvent('bellDelivered', { notifId, inAppPlayed });
  if (inAppPlayed) {
    notifee.cancelNotification(notifId).catch(() => {});
  }
}

// Call once from the component tree to handle bell notifications while app is foreground
export function registerForegroundEventHandler() {
  return notifee.onForegroundEvent(({ type, detail }) => {
    if (
      type === EventType.DELIVERED &&
      (detail.notification?.id === 'bell-prep' ||
        detail.notification?.id === 'bell-end')
    ) {
      handleBellDelivered(detail.notification.id);
    }
  });
}

export function getDisplayedBellNotificationIds() {
  return notifee
    .getDisplayedNotifications()
    .then((list) =>
      list
        .map((n) => n.notification?.id)
        .filter((id) => id === 'bell-prep' || id === 'bell-end')
    )
    .catch(() => []);
}
