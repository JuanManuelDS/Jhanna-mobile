import { AppState, ScrollView } from 'react-native';
import { render, fireEvent, act, within } from '@testing-library/react-native';
import CompleteScreen from '../src/screens/CompleteScreen';
import useAppStore from '../src/store/useAppStore';

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...rest }) =>
      React.createElement(View, rest, children),
    SafeAreaProvider: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

const makeNav = () => ({ reset: jest.fn(), navigate: jest.fn() });
const makeRoute = (params = {}) => ({ params });

const validParams = {
  duration: 10,
  streakCount: 5,
  date: new Date(2026, 3, 26).toISOString(),
};

describe('CompleteScreen', () => {
  it('renders without crashing with valid params', () => {
    const { toJSON } = render(
      <CompleteScreen navigation={makeNav()} route={makeRoute(validParams)} />
    );
    expect(toJSON()).toBeTruthy();
  });

  it('renders the duration row as `${duration} min`', () => {
    const { getByText } = render(
      <CompleteScreen navigation={makeNav()} route={makeRoute(validParams)} />
    );
    expect(getByText('10 min')).toBeTruthy();
  });

  it('says when a session added by hand took place', () => {
    const route = makeRoute({ ...validParams, addedFor: 'Wednesday, December 23, 7:30 PM' });
    const { getByText, queryByText } = render(<CompleteScreen navigation={makeNav()} route={route} />);
    expect(getByText('Meditation added')).toBeTruthy();
    expect(getByText('Wednesday, December 23, 7:30 PM')).toBeTruthy();
    expect(queryByText('Session Complete')).toBeNull();
  });

  it('renders the subtitle', () => {
    const { getByText } = render(
      <CompleteScreen navigation={makeNav()} route={makeRoute(validParams)} />
    );
    expect(getByText('Well done. Take this calm with you.')).toBeTruthy();
  });

  it('renders the streak row as `${streakCount} days` when plural', () => {
    const { getByText } = render(
      <CompleteScreen navigation={makeNav()} route={makeRoute(validParams)} />
    );
    expect(getByText('5 days')).toBeTruthy();
  });

  it('falls back to `1 day` (singular) when streakCount is missing', () => {
    const { getByText } = render(
      <CompleteScreen
        navigation={makeNav()}
        route={makeRoute({ duration: 10, date: validParams.date })}
      />
    );
    expect(getByText('1 day')).toBeTruthy();
  });

  it('Done resets the nav stack to Home', () => {
    const nav = makeNav();
    const { getByLabelText } = render(
      <CompleteScreen navigation={nav} route={makeRoute(validParams)} />
    );
    fireEvent.press(getByLabelText('Done'));
    expect(nav.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: 'Home' }],
    });
  });

  it('View Statistics navigates to the Statistics route', () => {
    const nav = makeNav();
    const { getByLabelText } = render(
      <CompleteScreen navigation={nav} route={makeRoute(validParams)} />
    );
    fireEvent.press(getByLabelText('View Statistics'));
    expect(nav.navigate).toHaveBeenCalledWith('Stats');
  });
});

describe('the log', () => {
  const originalRetry = useAppStore.getState().retrySaveSessions;
  let retry;
  const TIMESTAMP = new Date(2026, 11, 28, 7, 0).getTime();
  const stored = () => useAppStore.getState().sessions[0];

  beforeEach(() => {
    retry = jest.fn(() => Promise.resolve({ saved: true }));
    useAppStore.setState({
      sessions: [{ date: '2026-12-28', duration: 60, timestamp: TIMESTAMP }],
      retrySaveSessions: retry,
    });
  });
  afterEach(() => useAppStore.setState({ retrySaveSessions: originalRetry, sessions: [] }));

  const open = (nav = makeNav()) =>
    render(
      <CompleteScreen navigation={nav} route={makeRoute({ ...validParams, sessionTimestamp: TIMESTAMP })} />
    );
  const press = (element) => act(async () => { fireEvent.press(element); });

  it('saves every score as it is tapped, and clears one tapped again', async () => {
    const { getByLabelText } = open();
    const equanimity = (n) => getByLabelText(`How equanimous were you with what came up? ${n} of 5`);
    await press(equanimity(4));
    expect(stored().ratings).toEqual({ equanimity: 4 });
    await press(getByLabelText('How steady was your awareness? 2 of 5'));
    await press(equanimity(3));
    expect(stored().ratings).toEqual({ equanimity: 3, awareness: 2 });
    await press(equanimity(3));
    expect(stored().ratings).toEqual({ awareness: 2 });
    expect(retry).toHaveBeenCalledTimes(4);
  });

  it('ranks up to three difficulties, each with what was done about it', async () => {
    const { getByLabelText, getByTestId } = open();
    for (const word of ['Pain', 'Doubt', 'Wandering']) await press(getByLabelText(word));
    expect(getByLabelText('Doubt, number 2')).toBeTruthy();
    expect(getByLabelText('Craving').props.accessibilityState.disabled).toBe(true);
    await press(within(getByTestId('response-pain')).getByLabelText('Stayed with Vipassana'));
    await press(within(getByTestId('response-wandering')).getByLabelText('Switched to Anapana'));
    await press(getByLabelText('Doubt, number 2'));
    expect(stored().log).toEqual({
      difficulties: [{ id: 'pain', did: 'vipassana' }, { id: 'wandering', did: 'anapana' }],
    });
    await press(within(getByTestId('response-pain')).getByLabelText('Stayed with Vipassana'));
    expect(stored().log.difficulties[0]).toEqual({ id: 'pain' });
    await press(getByLabelText('None'));
    expect(stored().log).toEqual({ difficulties: [{ id: 'none' }] });
  });

  it('keeps the mind before and after apart, and shows the words for that time of day', async () => {
    const { getAllByLabelText, getByLabelText, queryByLabelText } = open();
    await press(getAllByLabelText('Sleepy')[0]);
    await press(getAllByLabelText('Calm')[1]);
    await press(getByLabelText('Slept badly'));
    expect(stored().log).toEqual({ before: ['sleepy'], after: ['calm'], context: ['sleptBadly'] });
    expect(queryByLabelText('Worked a lot')).toBeNull();
  });

  it('saves the note once the typing pauses, or when the screen closes', async () => {
    jest.useFakeTimers();
    const view = open();
    const note = view.getByLabelText('Note');
    fireEvent.changeText(note, 'A lot of');
    fireEvent.changeText(note, 'A lot of heat ');
    expect(retry).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(retry).toHaveBeenCalledTimes(1);
    expect(stored().log.note).toBe('A lot of heat');
    fireEvent.changeText(note, 'Changed');
    await act(async () => { view.unmount(); });
    expect(stored().log.note).toBe('Changed');
    jest.useRealTimers();
  });

  it('saves the note at once when the app goes to the background', async () => {
    jest.useFakeTimers();
    AppState.addEventListener.mockClear(); // React Native's Jest setup mocks it
    const view = open();
    fireEvent.changeText(view.getByLabelText('Note'), 'A lot of heat');
    expect(stored().log).toBeUndefined();
    const [event, onChange] = AppState.addEventListener.mock.calls[0];
    expect(event).toBe('change');
    await act(async () => onChange('background'));
    expect(stored().log.note).toBe('A lot of heat');
    expect(retry).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('keeps a note that was written from Statistics, which opens over this screen', async () => {
    jest.useFakeTimers();
    const view = open();
    const type = async (text) => {
      fireEvent.changeText(view.getByLabelText('Note'), text);
      await act(async () => { jest.advanceTimersByTime(1000); });
    };
    await type('First');
    await act(() => useAppStore.getState().logSession(TIMESTAMP, { note: 'Longer, from Statistics' }));
    expect(view.getByLabelText('Note').props.value).toBe('Longer, from Statistics');
    // Its own saving must not touch what is being typed, such as a last space.
    await type('Longer, from Statistics and ');
    expect(view.getByLabelText('Note').props.value).toBe('Longer, from Statistics and ');
    expect(stored().log.note).toBe('Longer, from Statistics and');
    jest.useRealTimers();
  });

  it('goes away when the session was changed or deleted from Statistics', async () => {
    const view = open();
    expect(view.getByText('How was this sit?')).toBeTruthy();
    await act(async () => useAppStore.setState({ sessions: [] }));
    expect(view.queryByText('How was this sit?')).toBeNull();
    expect(view.getByLabelText('Done')).toBeTruthy();
  });

  it('takes a tap on a word while the keyboard is open', () => {
    const { UNSAFE_getByType } = open();
    expect(UNSAFE_getByType(ScrollView).props).toMatchObject({
      keyboardShouldPersistTaps: 'handled',
      automaticallyAdjustKeyboardInsets: true,
    });
  });

  it('can be skipped', () => {
    const nav = makeNav();
    fireEvent.press(open(nav).getByLabelText('Done'));
    expect(nav.reset).toHaveBeenCalled();
    expect(retry).not.toHaveBeenCalled();
  });

  it('says so when it could not be saved, and tries again', async () => {
    retry.mockResolvedValueOnce({ saved: false });
    const { getByLabelText, getByText, queryByText } = open();
    await press(getByLabelText('Pain'));
    await press(getByText(/couldn't save this/));
    expect(queryByText(/couldn't save this/)).toBeNull();
    expect(stored().log.difficulties).toEqual([{ id: 'pain' }]);
  });
});
