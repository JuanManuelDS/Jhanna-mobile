import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, fireEvent, act } from '@testing-library/react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Clipboard from 'expo-clipboard';
import CheckInCard from '../src/components/CheckInCard';
import CheckInScreen from '../src/screens/CheckInScreen';
import SitLog from '../src/components/SitLog';
import useAppStore from '../src/store/useAppStore';

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...rest }) => React.createElement(View, rest, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const NOW = new Date(2026, 11, 28, 21, 0);
const TODAY = '2026-12-28';
const session = (day, hour, duration, extra) => ({
  date: `2026-12-${day}`,
  duration,
  timestamp: new Date(2026, 11, day, hour, duration).getTime(),
  ...extra,
});
const LOGGED = { log: { before: ['calm'] }, loggedAt: 1 };
const TIMER = { id: 't1', name: 'Evening', prepSeconds: 60, meditationTime: 17, startBell: 'Grave', endBell: 'Grave' };
const state = () => useAppStore.getState();
const press = (element) => act(async () => { fireEvent.press(element); });
const navigation = { goBack: jest.fn(), navigate: jest.fn() };
let alert;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await FileSystem.deleteAsync('file:///doc/meditation-history/history.json');
  await FileSystem.deleteAsync('file:///doc/meditation-history/check-ins.json');
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useAppStore.setState({
    sessions: [session(14, 7, 60, LOGGED), session(15, 20, 17)],
    deletedSessions: [],
    checkIns: [],
    plan: { morning: 60, evening: 17, group: 1 },
    savedTimers: [{ ...TIMER, id: 't0', name: 'Morning', meditationTime: 60 }, TIMER],
  });
});
afterEach(() => {
  jest.useRealTimers();
  alert.mockRestore();
});

describe('CheckInScreen', () => {
  const open = () => render(<CheckInScreen navigation={navigation} />);

  it('goes from the reflection to the copy and the next step', async () => {
    const view = open();
    expect(view.getByText('From Dec 14 to Dec 28')).toBeTruthy();
    expect(view.getByText('2 sits, 1 logged')).toBeTruthy();
    expect(view.getByLabelText('Add a minute: 18 min').props.accessibilityState.disabled).toBe(true);

    // Copied while the last words are still waiting to be saved.
    fireEvent.changeText(view.getByLabelText('How was your sila?'), 'Mostly good');
    await press(view.getByLabelText('Copy check-in'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('sila? Mostly good'));
    expect(view.getByText('Copied. Paste it into your AI chat.')).toBeTruthy();
    expect(state().checkIns).toEqual([
      expect.objectContaining({
        reflection: { sila: 'Mostly good' },
        copiedAt: NOW.getTime(),
        plan: { morning: 60, evening: 17, group: 1 },
      }),
    ]);

    await press(view.getByLabelText('Add a minute: 18 min'));
    expect(state().plan.evening).toBe(18);
    expect(state().checkIns[0]).toMatchObject({ step: 'add', closedAt: NOW.getTime() });
    expect(navigation.goBack).toHaveBeenCalled();

    // And offers to change the timer that had the old length.
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('Set "Evening" to 18 min too?');
    await act(async () => buttons[1].onPress());
    expect(state().savedTimers.map((t) => t.meditationTime)).toEqual([60, 18]);
  });

  it('continues where it was left, without starting a second one', async () => {
    const first = open();
    fireEvent.changeText(first.getByLabelText('How was your sila?'), 'Half');
    await act(async () => { first.unmount(); });
    const second = open();
    expect(second.getByLabelText('How was your sila?').props.value).toBe('Half');
    await press(second.getByLabelText('Copy check-in'));
    fireEvent.changeText(second.getByLabelText('How was your sila?'), 'Half done');
    await press(second.getByLabelText('Stay at 17 min'));
    await act(async () => { second.unmount(); });
    expect(state().checkIns).toHaveLength(1);
    expect(state().checkIns[0]).toMatchObject({ step: 'stay', reflection: { sila: 'Half done' } });
    expect(alert).not.toHaveBeenCalled();
  });

  it('does not count as copied when copying fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Clipboard.setStringAsync.mockRejectedValueOnce(new Error('no'));
    const view = open();
    await press(view.getByLabelText('Copy check-in'));
    expect(view.getByText(/couldn't be copied/)).toBeTruthy();
    expect(view.getByLabelText('Stay at 17 min').props.accessibilityState.disabled).toBe(true);
    warn.mockRestore();
  });
});

describe('the sitting plan', () => {
  it('changes with − and +, and offers the timer only when the evening changes', async () => {
    const view = render(<CheckInCard today={TODAY} onOpen={jest.fn()} />);
    await press(view.getByLabelText(/^My sitting plan/));
    await press(view.getByLabelText('Morning, less'));
    await press(view.getByLabelText('Group sittings, more'));
    await press(view.getByLabelText('Save'));
    expect(state().plan).toMatchObject({ morning: 55, evening: 17, group: 2 });
    expect(alert).not.toHaveBeenCalled();
    expect(view.getByText('Morning 55 min, evening 17 min, 2 group sittings a week')).toBeTruthy();

    await press(view.getByLabelText(/^My sitting plan/));
    await press(view.getByLabelText('Evening, more'));
    await press(view.getByLabelText('Cancel'));
    expect(state().plan.evening).toBe(17);
    await press(view.getByLabelText(/^My sitting plan/));
    await press(view.getByLabelText('Evening, more'));
    await press(view.getByLabelText('Save'));
    expect(state().plan.evening).toBe(18);
    expect(alert).toHaveBeenCalledTimes(1);
  });
});

// The complete screen stays open under Statistics, where the same sit can be opened.
describe('the note of a sit open in two places', () => {
  const SIT = session(15, 20, 17);
  const Two = ({ second }) => (
    <>
      <SitLog timestamp={SIT.timestamp} />
      {second ? <SitLog timestamp={SIT.timestamp} /> : null}
    </>
  );
  const note = (view, i) => view.getAllByLabelText('Note')[i];
  const type = (view, i, text) => act(async () => { fireEvent.changeText(note(view, i), text); });
  const pause = () => act(async () => { jest.advanceTimersByTime(800); });
  beforeEach(() => useAppStore.setState({ sessions: [SIT] }));

  it('shows in the first what was written in the second, and keeps it', async () => {
    const view = render(<Two second />);
    await type(view, 1, 'Written later');
    await pause();
    view.rerender(<Two second={false} />);
    expect(note(view, 0).props.value).toBe('Written later');
    await type(view, 0, `${note(view, 0).props.value}, and more`);
    await pause();
    expect(state().sessions[0].log.note).toBe('Written later, and more');
  });

  it('is emptied in the first when it was cleared in the second', async () => {
    const view = render(<Two second />);
    await type(view, 0, 'First');
    await pause();
    await type(view, 1, '');
    await pause();
    expect(note(view, 0).props.value).toBe('');
  });

  it('is left as typed while it saves itself', async () => {
    const view = render(<Two />);
    await type(view, 0, 'Two words ');
    await pause();
    expect(state().sessions[0].log.note).toBe('Two words');
    expect(note(view, 0).props.value).toBe('Two words ');
  });
});
