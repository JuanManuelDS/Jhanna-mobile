import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

// Second copy of the meditation history, kept outside AsyncStorage: on Android,
// AsyncStorage deletes its whole database if it fails to open twice in a row.
// The folder name is also listed in plugins/withHistoryBackup.js.
export const HISTORY_DIR = `${FileSystem.documentDirectory}meditation-history/`;
export const HISTORY_FILE = `${HISTORY_DIR}history.json`;
// The sitting plan and the check-ins, in the same folder so that they are backed up too.
export const CHECK_INS_FILE = `${HISTORY_DIR}check-ins.json`;

// Returns the raw text, or null when there is no copy yet. Throws if unreadable.
export async function readHistoryFile(file = HISTORY_FILE) {
  const info = await FileSystem.getInfoAsync(file);
  if (!info.exists) return null;
  return FileSystem.readAsStringAsync(file);
}

// A crash must never leave a half-written copy or none. On Android, a temp file is
// renamed over the old one. On iOS moveAsync deletes the old one first, but
// writeAsStringAsync itself replaces the file in one step.
export async function writeHistoryFile(text, file = HISTORY_FILE) {
  await FileSystem.makeDirectoryAsync(HISTORY_DIR, { intermediates: true });
  if (Platform.OS === 'ios') {
    await FileSystem.writeAsStringAsync(file, text);
    return;
  }
  const tmp = `${file}.tmp`;
  await FileSystem.writeAsStringAsync(tmp, text);
  await FileSystem.moveAsync({ from: tmp, to: file });
}
