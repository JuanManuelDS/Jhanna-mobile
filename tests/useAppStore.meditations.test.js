import * as FileSystem from 'expo-file-system';
import useAppStore from '../src/store/useAppStore';
import { PREDEFINED_MEDITATIONS } from '../src/utils/predefinedMeditations';

const { seedFile, clearFiles } = FileSystem.__testHelpers__;
const AUDIO_DIR = 'file:///doc/meditation-audio/';

function localUri(filename) {
  return `${AUDIO_DIR}${filename}`;
}

beforeEach(() => {
  clearFiles();
  jest.clearAllMocks();
  // Reset relevant meditation slice state
  useAppStore.setState({
    meditationsReady: false,
    meditationsCheckDone: false,
    meditationsStatus: 'idle',
    meditationsMissingIds: [],
    meditationsFailedIds: [],
    meditationsProgress: {},
    meditationsCompletedCount: 0,
    meditationsTotalCount: 0,
    meditationsError: null,
  });
  // Default: createDownloadResumable succeeds
  FileSystem.createDownloadResumable.mockImplementation((_url, tmpUri, _opts, progressCb) => ({
    downloadAsync: jest.fn(() => {
      FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
      if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
      return Promise.resolve({ status: 200, uri: tmpUri });
    }),
  }));
});

describe('checkMeditationFiles', () => {
  test('sets meditationsReady=true when all files are present', async () => {
    PREDEFINED_MEDITATIONS.forEach((m) => seedFile(localUri(m.filename), 1024));
    await useAppStore.getState().checkMeditationFiles();
    const s = useAppStore.getState();
    expect(s.meditationsReady).toBe(true);
    expect(s.meditationsCheckDone).toBe(true);
    expect(s.meditationsStatus).toBe('ready');
    expect(s.meditationsMissingIds).toHaveLength(0);
  });

  test('sets meditationsReady=false with missingIds when some files are absent', async () => {
    // Seed only the first half
    PREDEFINED_MEDITATIONS.slice(0, 6).forEach((m) => seedFile(localUri(m.filename), 1024));
    await useAppStore.getState().checkMeditationFiles();
    const s = useAppStore.getState();
    expect(s.meditationsReady).toBe(false);
    expect(s.meditationsCheckDone).toBe(true);
    expect(s.meditationsStatus).toBe('idle');
    expect(s.meditationsMissingIds).toHaveLength(PREDEFINED_MEDITATIONS.length - 6);
  });
});

describe('downloadMissingMeditations', () => {
  test('transitions idle → downloading → ready on full success', async () => {
    // Start with some missing files
    PREDEFINED_MEDITATIONS.slice(0, 3).forEach((m) => seedFile(localUri(m.filename), 1024));
    await useAppStore.getState().checkMeditationFiles();
    expect(useAppStore.getState().meditationsStatus).toBe('idle');

    await useAppStore.getState().downloadMissingMeditations();
    const s = useAppStore.getState();
    expect(s.meditationsStatus).toBe('ready');
    expect(s.meditationsReady).toBe(true);
    expect(s.meditationsFailedIds).toHaveLength(0);
    expect(s.meditationsError).toBeNull();
  });

  test('transitions to failed state when some downloads fail', async () => {
    useAppStore.setState({ meditationsMissingIds: ['day-1', 'day-2'] });

    // day-1 succeeds, day-2 fails
    FileSystem.createDownloadResumable
      .mockImplementationOnce((_url, tmpUri, _opts, progressCb) => ({
        downloadAsync: jest.fn(() => {
          FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
          if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
          return Promise.resolve({ status: 200 });
        }),
      }))
      .mockImplementationOnce(() => ({
        downloadAsync: jest.fn(() => Promise.reject(new Error('network error'))),
      }));

    await useAppStore.getState().downloadMissingMeditations();
    const s = useAppStore.getState();
    expect(s.meditationsStatus).toBe('failed');
    expect(s.meditationsReady).toBe(false);
    expect(s.meditationsFailedIds).toContain('day-2');
    expect(s.meditationsError).toBeTruthy();
  });

  test('does nothing and marks ready when missingIds is already empty', async () => {
    useAppStore.setState({ meditationsMissingIds: [] });
    await useAppStore.getState().downloadMissingMeditations();
    expect(useAppStore.getState().meditationsStatus).toBe('ready');
    expect(FileSystem.createDownloadResumable).not.toHaveBeenCalled();
  });
});

describe('retryMeditationDownloads', () => {
  test('re-attempts only the failed ids and resolves to ready on success', async () => {
    useAppStore.setState({
      meditationsStatus: 'failed',
      meditationsMissingIds: ['day-5'],
      meditationsFailedIds: ['day-5'],
    });

    await useAppStore.getState().retryMeditationDownloads();
    const s = useAppStore.getState();
    expect(s.meditationsStatus).toBe('ready');
    expect(s.meditationsReady).toBe(true);
    // Only one download was attempted
    expect(FileSystem.createDownloadResumable).toHaveBeenCalledTimes(1);
  });
});
