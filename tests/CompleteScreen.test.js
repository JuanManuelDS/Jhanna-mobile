import { render, fireEvent, waitFor } from '@testing-library/react-native';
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

describe('ratings', () => {
  const FOCUS = 'How easy was it to stay focused?';
  const BODY = 'How clearly did you feel your body?';
  const METTA = 'How easy was the metta?';
  const originalRateSession = useAppStore.getState().rateSession;
  let rateSession;

  beforeEach(() => {
    rateSession = jest.fn(() => Promise.resolve({ saved: true }));
    useAppStore.setState({ rateSession });
  });
  afterEach(() => useAppStore.setState({ rateSession: originalRateSession }));

  const open = (nav = makeNav()) =>
    render(
      <CompleteScreen navigation={nav} route={makeRoute({ ...validParams, sessionTimestamp: 123 })} />
    );

  it('saves every tap with all the answers so far', async () => {
    const { getByLabelText } = open();
    fireEvent.press(getByLabelText(`${FOCUS} 4 of 5`));
    fireEvent.press(getByLabelText(`${BODY} 2 of 5`));
    fireEvent.press(getByLabelText(`${METTA} 5 of 5`));
    await waitFor(() => expect(rateSession).toHaveBeenCalledTimes(3));
    expect(rateSession).toHaveBeenNthCalledWith(1, 123, { focus: 4 });
    expect(rateSession).toHaveBeenLastCalledWith(123, { focus: 4, body: 2, metta: 5 });
    expect(getByLabelText(`${BODY} 2 of 5`).props.accessibilityState.selected).toBe(true);
  });

  it('changes a rating, and clears it when the same value is tapped again', async () => {
    const { getByLabelText } = open();
    fireEvent.press(getByLabelText(`${FOCUS} 4 of 5`));
    fireEvent.press(getByLabelText(`${FOCUS} 3 of 5`));
    expect(rateSession).toHaveBeenLastCalledWith(123, { focus: 3 });
    fireEvent.press(getByLabelText(`${FOCUS} 3 of 5`));
    expect(rateSession).toHaveBeenLastCalledWith(123, {});
    await waitFor(() => expect(rateSession).toHaveBeenCalledTimes(3));
  });

  it('can be skipped', () => {
    const nav = makeNav();
    fireEvent.press(open(nav).getByLabelText('Done'));
    expect(nav.reset).toHaveBeenCalled();
    expect(rateSession).not.toHaveBeenCalled();
  });

  it('says so when a rating could not be saved, and retries the same answers', async () => {
    rateSession.mockResolvedValueOnce({ saved: false });
    const { getByLabelText, findByText, queryByText } = open();
    fireEvent.press(getByLabelText(`${FOCUS} 4 of 5`));
    fireEvent.press(await findByText(/couldn't save these ratings/));
    await waitFor(() => expect(queryByText(/couldn't save these ratings/)).toBeNull());
    expect(rateSession).toHaveBeenLastCalledWith(123, { focus: 4 });
  });
});
