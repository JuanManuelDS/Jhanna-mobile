import * as FileSystem from 'expo-file-system';

// GitHub Releases acts as the CDN for predefined meditation audio.
// Release assets are served via HTTPS; expo-file-system follows the GitHub → S3 302 automatically.
export const AUDIO_RELEASE_TAG = 'audio-v1';
export const AUDIO_RELEASE_BASE =
  'https://github.com/JuanManuelDS/Jhanna-mobile/releases/download';

// Subdirectory inside the app's persistent document directory for downloaded audio.
export const AUDIO_DIR = `${FileSystem.documentDirectory}meditation-audio/`;

export function buildAudioUrl(filename) {
  return `${AUDIO_RELEASE_BASE}/${AUDIO_RELEASE_TAG}/${encodeURIComponent(filename)}`;
}

export function getLocalAudioUri(filename) {
  return `${AUDIO_DIR}${filename}`;
}
