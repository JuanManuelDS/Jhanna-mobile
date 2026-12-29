import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, fireEvent, act } from '@testing-library/react-native';
import * as FileSystem from 'expo-file-system/legacy';
import SitScreen from '../src/screens/SitScreen';
import useAppStore from '../src/store/useAppStore';

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...rest }) => React.createElement(View, rest, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});
jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));

const NOW = new Date(2026, 11, 28, 21, 0);
const session = (day, hour, duration, extra) => ({
  date: `2026-12-${day}`,
  duration,
  timestamp: new Date(2026, 11, day, hour, duration).getTime(),
  ...extra,
});
const LOGGED = { log: { before: ['calm'] }, loggedAt: 1 };
const state = () => useAppStore.getState();
const press = (element) => act(async () => { fireEvent.press(element); });
const navigation = { goBack: jest.fn(), navigate: jest.fn() };
let alert;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await FileSystem.deleteAsync('file:///doc/meditation-history/history.json');
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useAppStore.setState({ deletedSessions: [] });
});
afterEach(() => {
  jest.useRealTimers();
  alert.mockRestore();
});

const GROUP = session(16, 19, 60, { manual: true, group: true, ...LOGGED });
const open = (s) => {
  useAppStore.setState({ sessions: [s] });
  return render(<SitScreen navigation={navigation} route={{ params: { timestamp: s.timestamp } }} />);
};

it('fills in the log of a past sit, whose time can’t change', async () => {
  const view = open(session(15, 20, 17));
  expect(view.getByTestId('sit-details')).toHaveTextContent(/^Tuesday, December 15, 8:00\sPM, 17 min$/);
  await press(view.getByLabelText('Pain'));
  expect(state().sessions[0].log).toEqual({ difficulties: [{ id: 'pain' }] });
  expect(view.queryByLabelText('Edit time and length')).toBeNull();
});

it('follows a sit added by hand when its time changes', async () => {
  const view = open(GROUP);
  expect(view.getByTestId('sit-details')).toHaveTextContent(/60 min, group sitting$/);
  await press(view.getByLabelText('Edit time and length'));
  await press(view.getByLabelText('5 minutes shorter'));
  await press(view.getByLabelText('Save'));
  expect(view.getByTestId('sit-details')).toHaveTextContent(/55 min, group sitting$/);
  await press(view.getByLabelText('Pain'));
  expect(state().sessions).toHaveLength(1);
  expect(state().sessions[0].log).toEqual({ before: ['calm'], difficulties: [{ id: 'pain' }] });
  expect(navigation.goBack).not.toHaveBeenCalled();
});

it('keeps a note typed just before its time changes', async () => {
  const view = open(GROUP);
  fireEvent.changeText(view.getByLabelText('Note'), 'A lot of heat');
  await press(view.getByLabelText('Edit time and length'));
  await press(view.getByLabelText('5 minutes shorter'));
  await press(view.getByLabelText('Save'));
  expect(state().sessions[0]).toMatchObject({
    duration: 55,
    log: { before: ['calm'], note: 'A lot of heat' },
  });
  expect(view.getByLabelText('Note').props.value).toBe('A lot of heat');
});

it('goes back when the sit is deleted', async () => {
  const view = open(GROUP);
  await press(view.getByLabelText('Edit time and length'));
  await press(view.getByLabelText('Delete'));
  await act(async () => alert.mock.calls.at(-1)[2].find((b) => b.text === 'Delete').onPress());
  expect(state().sessions).toHaveLength(0);
  expect(navigation.goBack).toHaveBeenCalled();
});
