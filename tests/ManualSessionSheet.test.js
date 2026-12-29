import { Alert, Platform } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import ManualSessionSheet from '../src/components/ManualSessionSheet';
import SessionRow from '../src/components/SessionRow';
import useAppStore from '../src/store/useAppStore';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: 'DateTimePicker',
  DateTimePickerAndroid: { open: jest.fn() },
}));

const NOW = new Date(2026, 11, 24, 18, 10);
const session = (day, hour, duration, extra) => ({
  date: `2026-12-${day}`,
  duration,
  timestamp: new Date(2026, 11, day, hour, duration).getTime(),
  ...extra,
});
const GROUP = session(16, 19, 45, {
  manual: true,
  ratings: { equanimity: 4 },
  ratedAt: 5,
  log: { before: ['calm'], note: 'kept' },
  loggedAt: 6,
});

let alert;
const onClose = jest.fn();
const onAdded = jest.fn();
const onChanged = jest.fn();
const open = (props) => render(<ManualSessionSheet onClose={onClose} onAdded={onAdded} onChanged={onChanged} {...props} />);
const press = async (element) => {
  await act(async () => {
    fireEvent.press(element);
  });
};
// Android's switch calls it `on`.
const isOn = (element) => element.props.on ?? element.props.value;
const stored = () => useAppStore.getState().sessions;
const pressAlert = (text) =>
  act(async () => {
    await alert.mock.calls.at(-1)[2].find((b) => b.text === text).onPress();
  });

const originalOS = Platform.OS;

beforeEach(() => {
  Platform.OS = 'android';
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useAppStore.setState({
    sessions: [session(22, 7, 30), session(24, 7, 30)],
    deletedSessions: [],
    sessionDefaults: { lastPredefinedId: null, lastTimerId: null, lastAdded: null },
    retrySaveSessions: jest.fn(async () => ({ saved: true, streak: { current: 3, longest: 3 } })),
  });
});
afterEach(() => {
  Platform.OS = originalOS;
  jest.useRealTimers();
  alert.mockRestore();
});

describe('adding', () => {
  it('saves the chosen day, time and length once, and goes on to the complete screen', async () => {
    const view = open();
    fireEvent.press(view.getByLabelText('Yesterday'));
    fireEvent.press(view.getByLabelText('Start time, 5:40 PM'));
    const [{ onChange, is24Hour }] = DateTimePickerAndroid.open.mock.calls[0];
    expect(is24Hour).toBe(false);
    act(() => onChange({ type: 'dismissed' }));
    act(() => onChange({ type: 'set' }, new Date(2026, 11, 23, 19, 30)));
    fireEvent.changeText(view.getByLabelText('Length in minutes'), '45');
    expect(view.getByText('Ended at 8:15 PM')).toBeTruthy();

    await act(async () => {
      fireEvent.press(view.getByLabelText('Add'));
      fireEvent.press(view.getByLabelText('Add'));
    });
    const timestamp = new Date(2026, 11, 23, 20, 15).getTime();
    expect(stored().filter((s) => s.manual)).toEqual([
      { date: '2026-12-23', duration: 45, timestamp, manual: true, addedAt: expect.any(Number) },
    ]);
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(onAdded).toHaveBeenCalledWith({
      duration: 45,
      streakCount: 3,
      sessionTimestamp: timestamp,
      addedFor: 'Wednesday, December 23, 7:30 PM',
    });
  });

  it('marks a group sitting only when the switch is on, and never remembers it', async () => {
    const view = open();
    const group = view.getByLabelText('Group sitting');
    expect(isOn(group)).toBe(false);
    fireEvent(group, 'valueChange', true);
    await press(view.getByLabelText('Add'));
    expect(stored().at(-1)).toMatchObject({ manual: true, group: true });
    view.unmount();
    expect(isOn(open().getByLabelText('Group sitting'))).toBe(false);
  });

  it('on iOS picks the time under the row, because the Android dialog does not exist', async () => {
    Platform.OS = 'ios';
    const view = open();
    fireEvent.press(view.getByLabelText('Yesterday'));
    fireEvent.press(view.getByLabelText('Start time, 5:40 PM'));
    expect(DateTimePickerAndroid.open).not.toHaveBeenCalled();
    const picker = view.getByTestId('ios-time-picker');
    expect(picker.props.value).toEqual(new Date(2026, 11, 23, 17, 40));
    act(() => picker.props.onChange({ type: 'dismissed' }, new Date(2026, 11, 23, 9)));
    act(() => picker.props.onChange({ type: 'set' }, new Date(2026, 11, 23, 19, 37)));
    fireEvent.press(view.getByLabelText('Start time, 7:37 PM'));
    expect(view.queryByTestId('ios-time-picker')).toBeNull();
    fireEvent.changeText(view.getByLabelText('Length in minutes'), '45');
    await press(view.getByLabelText('Add'));
    const timestamp = new Date(2026, 11, 23, 20, 22).getTime();
    expect(stored().filter((s) => s.manual)).toEqual([
      { date: '2026-12-23', duration: 45, timestamp, manual: true, addedAt: expect.any(Number) },
    ]);
  });

  it('cannot add one that has not ended', async () => {
    const view = open();
    fireEvent.press(view.getByLabelText('15 minutes later'));
    expect(view.getByText(/That ends at 6:15 PM, which is still to come/)).toBeTruthy();
    expect(view.getByLabelText('Add').props.accessibilityState.disabled).toBe(true);
    await press(view.getByLabelText('Add'));
    expect(stored()).toHaveLength(2);
  });

  it('warns about another session at that time, but allows it', async () => {
    useAppStore.setState({
      sessionDefaults: { lastAdded: { startMinutes: 7 * 60, duration: 20 } },
    });
    const view = open();
    expect(view.getByText(/already have a meditation at that time: 7:00 AM, 30 min/)).toBeTruthy();
    await press(view.getByLabelText('Add'));
    expect(stored()).toHaveLength(3);
  });

  it('picks another day in the calendar, never a future one', () => {
    const view = open();
    fireEvent.press(view.getByLabelText('Other day'));
    expect(view.getByLabelText('Tuesday, December 22, has a session')).toBeTruthy();
    expect(view.getByLabelText('Friday, December 25').props.accessibilityState.disabled).toBe(true);
    expect(view.getByLabelText('Next month').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(view.getByLabelText('Previous month'));
    fireEvent.press(view.getByLabelText('Wednesday, November 18'));
    expect(view.getByLabelText('Wed, Nov 18').props.accessibilityState.selected).toBe(true);
    fireEvent.press(view.getByLabelText('Today'));
    expect(view.queryByTestId('day-calendar')).toBeNull();
  });

  it('keeps the length between 1 and 240 minutes', () => {
    const view = open();
    const input = view.getByLabelText('Length in minutes');
    fireEvent.changeText(input, '999');
    fireEvent(input, 'blur');
    expect(input.props.value).toBe('240');
    fireEvent.changeText(input, '0');
    fireEvent(input, 'blur');
    expect(input.props.value).toBe('240');
    fireEvent.changeText(input, '3');
    fireEvent(input, 'blur');
    fireEvent.press(view.getByLabelText('5 minutes shorter'));
    expect(input.props.value).toBe('1');
  });

  it('offers to try again when the phone cannot save it', async () => {
    const retry = useAppStore.getState().retrySaveSessions;
    retry.mockResolvedValueOnce({ saved: false, streak: { current: 1, longest: 3 } });
    const view = open();
    await press(view.getByLabelText('Add'));
    expect(onAdded).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toBe('Session not saved');
    await pressAlert('Try again');
    expect(onAdded).toHaveBeenCalledWith(
      expect.objectContaining({ streakCount: 3, sessionTimestamp: expect.any(Number) })
    );
    expect(stored()).toHaveLength(3);
  });
});

describe('changing', () => {
  beforeEach(() => useAppStore.setState({ sessions: [GROUP, ...stored()] }));

  it('saves a new length with the ratings and log it had', async () => {
    const view = open({ session: GROUP });
    expect(view.getByText('Edit meditation')).toBeTruthy();
    expect(view.queryByText(/already have/)).toBeNull();
    fireEvent.press(view.getByLabelText('5 minutes longer'));
    await press(view.getByLabelText('Save'));
    expect(stored().filter((s) => s.manual)).toEqual([
      { ...GROUP, duration: 50, timestamp: GROUP.timestamp + 5 * 60000 },
    ]);
    expect(onClose).toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledWith({ timestamp: GROUP.timestamp + 5 * 60000 });
  });

  it('can mark a past one as a group sitting, and take it back', async () => {
    const view = open({ session: GROUP });
    fireEvent(view.getByLabelText('Group sitting'), 'valueChange', true);
    await press(view.getByLabelText('Save'));
    const marked = stored().find((s) => s.manual);
    expect(marked).toMatchObject({ duration: 45, group: true, ratings: GROUP.ratings, log: GROUP.log });
    view.unmount();

    const again = open({ session: marked });
    expect(isOn(again.getByLabelText('Group sitting'))).toBe(true);
    fireEvent(again.getByLabelText('Group sitting'), 'valueChange', false);
    await press(again.getByLabelText('Save'));
    expect(stored().find((s) => s.manual)).not.toHaveProperty('group');
  });

  it('writes nothing when nothing changed', async () => {
    const view = open({ session: GROUP });
    await press(view.getByLabelText('Save'));
    expect(onClose).toHaveBeenCalled();
    expect(useAppStore.getState().retrySaveSessions).not.toHaveBeenCalled();
  });

  it('deletes only after confirming', async () => {
    const view = open({ session: GROUP });
    await press(view.getByLabelText('Delete'));
    expect(stored()).toHaveLength(3);
    await pressAlert('Delete');
    expect(stored()).toHaveLength(2);
    expect(stored().some((s) => s.manual)).toBe(false);
    expect(onClose).toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledWith({ timestamp: undefined });
  });
});

it('every session in a list can be opened, and says what it was', () => {
  const onOpen = jest.fn();
  const row = (s) => render(<SessionRow session={s} onOpen={onOpen} />);
  const byHand = row(GROUP);
  fireEvent.press(byHand.getByLabelText('Open Dec 16, 7:00 PM, 45 min'));
  expect(onOpen).toHaveBeenLastCalledWith(GROUP);
  expect(byHand.getByText('7:00 PM, added by hand')).toBeTruthy();
  byHand.unmount();

  const group = row({ ...GROUP, group: true });
  expect(group.getByText('7:00 PM, group sitting')).toBeTruthy();
  group.unmount();

  const timed = row(session(22, 7, 30));
  fireEvent.press(timed.getByTestId('session-row'));
  expect(onOpen).toHaveBeenLastCalledWith(session(22, 7, 30));
  expect(timed.getByText('7:00 AM')).toBeTruthy();
});
