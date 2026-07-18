import * as FileSystem from 'expo-file-system/legacy';
import { AUDIO_DIR, getLocalAudioUri } from './audioManifest';
import { PREDEFINED_MEDITATIONS } from './predefinedMeditations';

export async function ensureAudioDir() {
  const info = await FileSystem.getInfoAsync(AUDIO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true });
  }
}

export async function checkAllPresent() {
  await ensureAudioDir();
  const missingIds = [];
  for (const m of PREDEFINED_MEDITATIONS) {
    const info = await FileSystem.getInfoAsync(getLocalAudioUri(m.filename));
    if (!info.exists || info.size === 0) {
      missingIds.push(m.id);
    }
  }
  return { allPresent: missingIds.length === 0, missingIds };
}

export async function downloadMissing(missingIds, onProgress = () => {}) {
  await ensureAudioDir();

  const entries = missingIds
    .map((id) => PREDEFINED_MEDITATIONS.find((m) => m.id === id))
    .filter(Boolean);

  const succeededIds = [];
  const failedIds = [];
  let nextIndex = 0;

  async function worker() {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const index = nextIndex++;
      if (index >= entries.length) break;

      const m = entries[index];
      const finalUri = getLocalAudioUri(m.filename);
      const tmpUri = `${finalUri}.tmp`;

      // Remove any leftover temp file from a prior crash so the download starts clean.
      await FileSystem.deleteAsync(tmpUri, { idempotent: true });

      try {
        const dl = FileSystem.createDownloadResumable(
          m.remoteUrl,
          tmpUri,
          {},
          (p) => {
            const total = p.totalBytesExpectedToWrite;
            const written = p.totalBytesWritten;
            const fraction = total > 0 ? written / total : 0;
            onProgress({ id: m.id, fraction, status: 'downloading' });
          }
        );

        const result = await dl.downloadAsync();

        if (!result || (result.status !== undefined && (result.status < 200 || result.status >= 300))) {
          throw new Error(`HTTP ${result?.status ?? 'unknown'}`);
        }

        const tmpInfo = await FileSystem.getInfoAsync(tmpUri);
        if (!tmpInfo.exists || tmpInfo.size === 0) {
          throw new Error('Empty file after download');
        }

        await FileSystem.moveAsync({ from: tmpUri, to: finalUri });

        succeededIds.push(m.id);
        onProgress({ id: m.id, fraction: 1, status: 'done' });
      } catch (err) {
        console.warn('[audioDownloader] failed to download', m.id, err?.message ?? err);
        await FileSystem.deleteAsync(tmpUri, { idempotent: true });
        failedIds.push(m.id);
      }
    }
  }

  await Promise.all([worker(), worker(), worker()]);

  return { succeededIds, failedIds };
}
