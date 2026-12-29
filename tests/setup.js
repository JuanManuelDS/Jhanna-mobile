jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View } = require('react-native');

  const AnimatedView = React.forwardRef((props, ref) =>
    React.createElement(View, { ref, ...props })
  );
  AnimatedView.displayName = 'Animated.View';

  return {
    __esModule: true,
    default: { View: AnimatedView, createAnimatedComponent: (C) => C },
    View: AnimatedView,
    createAnimatedComponent: (C) => C,
    useSharedValue: (initial) => ({ value: initial }),
    useAnimatedStyle: () => ({}),
    useAnimatedProps: () => ({}),
    withRepeat: (_n, v) => v,
    withTiming: (v, _opts, cb) => { if (cb) cb(true); return v; },
    withDelay: (_d, v) => v,
    withSequence: (...args) => args[args.length - 1],
    cancelAnimation: () => {},
    runOnJS: (fn) => fn,
    Easing: { linear: 0, inOut: () => () => 0, ease: () => 0, out: () => 0, in: () => 0, cubic: 0 },
  };
});

jest.mock('expo-font', () => ({
  useFonts: () => [true],
  isLoaded: () => true,
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = (props) =>
    React.createElement(View, { accessibilityLabel: props.name, ...props });
  return {
    MaterialCommunityIcons: Icon,
    Ionicons: Icon,
  };
});

// In-memory AsyncStorage mock
const _storage = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key) => Promise.resolve(_storage[key] ?? null)),
  setItem: jest.fn((key, value) => { _storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key) => { delete _storage[key]; return Promise.resolve(); }),
  clear: jest.fn(() => { Object.keys(_storage).forEach((k) => delete _storage[k]); return Promise.resolve(); }),
  getAllKeys: jest.fn(() => Promise.resolve(Object.keys(_storage))),
  multiGet: jest.fn((keys) => Promise.resolve(keys.map((k) => [k, _storage[k] ?? null]))),
  multiSet: jest.fn((pairs) => { pairs.forEach(([k, v]) => { _storage[k] = v; }); return Promise.resolve(); }),
}));

jest.mock('expo-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    BlurView: ({ children, ...rest }) => React.createElement(View, rest, children),
  };
});

// @notifee/react-native mock
jest.mock('@notifee/react-native', () => {
  const EventType = { DELIVERED: 0, PRESS: 1, ACTION_PRESS: 2, DISMISSED: 3 };
  const TriggerType = { TIMESTAMP: 0, INTERVAL: 1 };
  const AndroidImportance = { NONE: 0, MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4 };
  const AlarmType = { SET: 0, SET_AND_ALLOW_WHILE_IDLE: 1, SET_EXACT: 2, SET_EXACT_AND_ALLOW_WHILE_IDLE: 3 };
  const AndroidNotificationSetting = { NOT_SUPPORTED: -1, DISABLED: 0, ENABLED: 1 };
  const AndroidVisibility = { PRIVATE: 0, PUBLIC: 1, SECRET: -1 };

  const notifee = {
    createChannel: jest.fn(() => Promise.resolve('channel-id')),
    displayNotification: jest.fn(() => Promise.resolve()),
    getDisplayedNotifications: jest.fn(() => Promise.resolve([])),
    getTriggerNotificationIds: jest.fn(() => Promise.resolve([])),
    createTriggerNotification: jest.fn(() => Promise.resolve()),
    cancelNotification: jest.fn(() => Promise.resolve()),
    cancelTriggerNotification: jest.fn(() => Promise.resolve()),
    cancelDisplayedNotification: jest.fn(() => Promise.resolve()),
    getNotificationSettings: jest.fn(() => Promise.resolve({ android: { alarm: 1 } })),
    stopForegroundService: jest.fn(() => Promise.resolve()),
    registerForegroundService: jest.fn(),
    onForegroundEvent: jest.fn(() => jest.fn()),
    onBackgroundEvent: jest.fn(),
    requestPermission: jest.fn(() => Promise.resolve({ authorizationStatus: 1 })),
    getPowerManagerInfo: jest.fn(() => Promise.resolve({ activity: null })),
    openPowerManagerSettings: jest.fn(() => Promise.resolve()),
  };

  return {
    __esModule: true,
    default: notifee,
    EventType,
    TriggerType,
    AndroidImportance,
    AlarmType,
    AndroidNotificationSetting,
    AndroidVisibility,
    InterruptionModeAndroid: { DoNotMix: 1, DuckOthers: 2 },
  };
});

// expo-file-system in-memory mock
// Source imports from 'expo-file-system/legacy' (SDK 54 moved these APIs there),
// so mock that path and alias the bare specifier to it for existing test imports.
const _fsFiles = {}; // uri -> { size, text? }
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: jest.fn((uri) =>
    Promise.resolve(
      _fsFiles[uri]
        ? { exists: true, size: _fsFiles[uri].size, uri }
        : { exists: false, size: 0, uri }
    )
  ),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  readAsStringAsync: jest.fn((uri) =>
    _fsFiles[uri]
      ? Promise.resolve(_fsFiles[uri].text ?? '')
      : Promise.reject(new Error(`no such file: ${uri}`))
  ),
  writeAsStringAsync: jest.fn((uri, text) => {
    _fsFiles[uri] = { size: text.length, text };
    return Promise.resolve();
  }),
  deleteAsync: jest.fn((uri) => {
    delete _fsFiles[uri];
    return Promise.resolve();
  }),
  moveAsync: jest.fn(({ from, to }) => {
    if (_fsFiles[from]) {
      _fsFiles[to] = _fsFiles[from];
      delete _fsFiles[from];
    }
    return Promise.resolve();
  }),
  createDownloadResumable: jest.fn((_url, tmpUri, _opts, progressCb) => ({
    downloadAsync: jest.fn(() => {
      _fsFiles[tmpUri] = { size: 1024 };
      if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
      return Promise.resolve({ status: 200, uri: tmpUri });
    }),
  })),
  __testHelpers__: {
    seedFile: (uri, size = 1024) => { _fsFiles[uri] = { size }; },
    clearFiles: () => { Object.keys(_fsFiles).forEach((k) => delete _fsFiles[k]); },
  },
}));
jest.mock('expo-file-system', () => require('expo-file-system/legacy'));

// expo-av mock
jest.mock('expo-av', () => ({
  Audio: {
    Sound: {
      createAsync: jest.fn(() =>
        Promise.resolve({
          sound: {
            playAsync: jest.fn(() => Promise.resolve()),
            replayAsync: jest.fn(() => Promise.resolve()),
            pauseAsync: jest.fn(() => Promise.resolve()),
            stopAsync: jest.fn(() => Promise.resolve()),
            unloadAsync: jest.fn(() => Promise.resolve()),
            setOnPlaybackStatusUpdate: jest.fn(),
            getStatusAsync: jest.fn(() =>
              Promise.resolve({ isLoaded: true, durationMillis: 7 * 60 * 1000 })
            ),
          },
          status: { durationMillis: 7 * 60 * 1000 },
        })
      ),
    },
    setAudioModeAsync: jest.fn(() => Promise.resolve()),
  },
}));

// The computer running the tests may be in Spanish.
jest.mock('../src/i18n/phoneLanguage', () => ({ phoneLanguage: () => 'en' }));

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
