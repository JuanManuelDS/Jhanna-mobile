import * as FileSystem from 'expo-file-system';
import {
  getPredefinedAudioSource,
  getPredefinedAudioDurationMs,
  _resetPredefinedAudioDurationCache,
} from '../src/utils/predefinedMeditations';
import { buildAudioUrl, AUDIO_RELEASE_TAG } from '../src/utils/audioManifest';

const { seedFile, clearFiles } = FileSystem.__testHelpers__;
const AUDIO_DIR = 'file:///doc/meditation-audio/';

beforeEach(() => {
  clearFiles();
  jest.clearAllMocks();
  _resetPredefinedAudioDurationCache();
});

describe('getPredefinedAudioSource', () => {
  test('returns a local file URI for a known id', () => {
    const source = getPredefinedAudioSource('day-1');
    expect(source).toEqual({
      uri: `${AUDIO_DIR}Day01_Morning_Chantings_Chanting_10day.mp3`,
    });
  });

  test('returns null for an unknown id', () => {
    expect(getPredefinedAudioSource('not-a-real-id')).toBeNull();
  });
});

describe('buildAudioUrl', () => {
  test('produces the expected GitHub Releases URL', () => {
    const url = buildAudioUrl('Day01_Morning_Chantings_Chanting_10day.mp3');
    expect(url).toBe(
      `https://github.com/JuanManuelDS/Jhanna-mobile/releases/download/${AUDIO_RELEASE_TAG}/Day01_Morning_Chantings_Chanting_10day.mp3`
    );
  });
});

describe('getPredefinedAudioDurationMs', () => {
  test('returns null without caching when the file is absent', async () => {
    const result = await getPredefinedAudioDurationMs('day-1');
    expect(result).toBeNull();
    // Second call should still go to getInfoAsync, not return a cached value
    const second = await getPredefinedAudioDurationMs('day-1');
    expect(second).toBeNull();
    // Two separate getInfoAsync calls (no short-circuit from cache)
    expect(FileSystem.getInfoAsync).toHaveBeenCalledTimes(2);
  });

  test('returns null without caching when the file is zero bytes', async () => {
    seedFile(`${AUDIO_DIR}Day01_Morning_Chantings_Chanting_10day.mp3`, 0);
    const result = await getPredefinedAudioDurationMs('day-1');
    expect(result).toBeNull();
  });

  test('returns duration and caches it when file is present', async () => {
    seedFile(`${AUDIO_DIR}Day01_Morning_Chantings_Chanting_10day.mp3`, 1024);
    const { Audio } = require('expo-av');

    const first = await getPredefinedAudioDurationMs('day-1');
    expect(first).toBe(7 * 60 * 1000); // matches mock in setup.js

    // Second call should use cache — no second createAsync call
    const createAsyncCallCount = Audio.Sound.createAsync.mock.calls.length;
    const second = await getPredefinedAudioDurationMs('day-1');
    expect(second).toBe(first);
    expect(Audio.Sound.createAsync.mock.calls.length).toBe(createAsyncCallCount);
  });

  test('returns null for an unknown id', async () => {
    const result = await getPredefinedAudioDurationMs('not-real');
    expect(result).toBeNull();
  });
});
