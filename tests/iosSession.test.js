import { AppState, Platform } from 'react-native';
import notifee from '@notifee/react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import { renderHook, act } from '@testing-library/react-native';
import * as sessionService from '../src/services/sessionService';
import { startKeepAlive, stopKeepAlive } from '../src/services/keepAlive';
import { useBells } from '../src/hooks/useBells';
import { HISTORY_FILE, readHistoryFile, writeHistoryFile } from '../src/utils/historyFile';

const originalOS = Platform.OS;
const SESSION = { prepSec: 60, medSec: 600, startBell: 'Aguda', endBell: 'Grave', isPredefined: false };

let sounds;
let appStateListeners;

beforeEach(() => {
  jest.clearAllMocks();
  sounds = [];
  jest.spyOn(Audio.Sound, 'createAsync').mockImplementation(async (source, options) => {
    const sound = {
      options,
      playAsync: jest.fn(() => Promise.resolve()),
      replayAsync: jest.fn(() => Promise.resolve()),
      unloadAsync: jest.fn(() => Promise.resolve()),
      getStatusAsync: jest.fn(() => Promise.resolve({ isLoaded: true })),
    };
    sounds.push(sound);
    return { sound };
  });
  appStateListeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) };
  });
});
afterEach(() => {
  stopKeepAlive();
  Platform.OS = originalOS;
  jest.restoreAllMocks();
});

describe('on iOS', () => {
  beforeEach(() => {
    Platform.OS = 'ios';
  });

  test('a silent track keeps the app running through pauses, until the session stops', async () => {
    await sessionService.start(SESSION);
    expect(sounds).toHaveLength(1);
    expect(sounds[0].options).toEqual({ shouldPlay: true, isLooping: true });
    await sessionService.pause();
    await sessionService.resume();
    expect(sounds[0].unloadAsync).not.toHaveBeenCalled();
    await sessionService.stop();
    expect(sounds[0].unloadAsync).toHaveBeenCalledTimes(1);
    expect(appStateListeners.size).toBe(0);
  });

  test('guided meditations are kept running too', async () => {
    await sessionService.start({ ...SESSION, isPredefined: true });
    expect(sounds).toHaveLength(1);
  });

  test('the track plays again when the user returns, for example after a call', async () => {
    await startKeepAlive();
    appStateListeners.forEach((listener) => listener('active'));
    expect(sounds[0].playAsync).toHaveBeenCalledTimes(1);
  });

  test('a session that ends while the track loads leaves nothing playing', async () => {
    const starting = startKeepAlive();
    stopKeepAlive();
    await starting;
    expect(sounds[0].unloadAsync).toHaveBeenCalledTimes(1);
  });

  test('a session still starts, with its bells, if the track cannot load', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    Audio.Sound.createAsync.mockRejectedValue(new Error('no audio'));
    await sessionService.start(SESSION);
    expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(2);
  });

  test('no banner is shown on start, pause or resume', async () => {
    await sessionService.start(SESSION);
    await sessionService.pause();
    await sessionService.resume();
    expect(notifee.displayNotification).not.toHaveBeenCalled();
  });

  test('backup bells use the chosen sound', async () => {
    await sessionService.start(SESSION);
    const sounds = notifee.createTriggerNotification.mock.calls.map(([n]) => [n.id, n.ios.sound]);
    expect(sounds).toEqual([
      ['bell-prep', 'aguda.wav'],
      ['bell-end', 'grave.wav'],
    ]);
  });

  test('the backup bell is cancelled once the in-app bell played, and only then', async () => {
    const { result } = await renderHook(() => useBells({ startBell: 'Aguda', endBell: 'Grave' }));
    await act(async () => {});
    await act(() => result.current.playEndBell());
    expect(notifee.cancelTriggerNotification.mock.calls).toEqual([['bell-end']]);

    notifee.cancelTriggerNotification.mockClear();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    sounds.forEach((s) => s.replayAsync.mockRejectedValue(new Error('no audio')));
    Audio.Sound.createAsync.mockRejectedValue(new Error('no audio'));
    await act(() => result.current.playEndBell());
    expect(notifee.cancelTriggerNotification).not.toHaveBeenCalled();
  });

  test('the history file is replaced in one step, never moved over the old one', async () => {
    await writeHistoryFile('one');
    await writeHistoryFile('two');
    expect(await readHistoryFile()).toBe('two');
    expect(FileSystem.moveAsync).not.toHaveBeenCalled();
    expect(FileSystem.deleteAsync).not.toHaveBeenCalled();
    expect(FileSystem.writeAsStringAsync.mock.calls.map(([uri]) => uri)).toEqual([
      HISTORY_FILE,
      HISTORY_FILE,
    ]);
  });
});

describe('on Android, nothing changes', () => {
  beforeEach(() => {
    Platform.OS = 'android';
  });

  test('the foreground service keeps the app running, with no silent track', async () => {
    await sessionService.start(SESSION);
    expect(sounds).toHaveLength(0);
    expect(notifee.displayNotification).toHaveBeenCalledWith(
      expect.objectContaining({ android: expect.objectContaining({ asForegroundService: true }) })
    );
  });

  test('the backup bell stays scheduled after the in-app bell', async () => {
    const { result } = await renderHook(() => useBells({ startBell: 'Aguda', endBell: 'Grave' }));
    await act(async () => {});
    await act(() => result.current.playEndBell());
    expect(notifee.cancelTriggerNotification).not.toHaveBeenCalled();
  });

  test('the history file is written aside and renamed', async () => {
    await writeHistoryFile('one');
    expect(FileSystem.moveAsync).toHaveBeenCalledWith({
      from: `${HISTORY_FILE}.tmp`,
      to: HISTORY_FILE,
    });
  });
});
