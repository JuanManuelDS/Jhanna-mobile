import React from 'react';
import { render, fireEvent, within } from '@testing-library/react-native';
import StatsScreen from '../src/screens/StatsScreen';
import SessionsScreen from '../src/screens/SessionsScreen';
import useAppStore from '../src/store/useAppStore';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  const Pass = ({ children, ...rest }) => React.createElement(View, rest, children);
  const TextNode = ({ children, ...rest }) => React.createElement(Text, rest, children);
  return {
    __esModule: true,
    default: Pass,
    Svg: Pass,
    Rect: Pass,
    Line: Pass,
    Path: Pass,
    Circle: Pass,
    Defs: Pass,
    LinearGradient: Pass,
    RadialGradient: Pass,
    Stop: Pass,
    G: Pass,
    Text: TextNode,
  };
});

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

jest.mock('../src/utils/date', () => ({ todayLocalISO: () => '2026-12-23' }));

jest.mock('../src/store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn(),
}));

function setStore(partial) {
  const store = {
    sessions: [],
    streak: { current: 0, longest: 0 },
    settings: { prepTime: 1, meditationTime: 10 },
    hydrated: true,
    ...partial,
  };
  useAppStore.mockImplementation((selector) => selector(store));
}

function session(date, duration, hour = 7) {
  const start = new Date(`${date}T00:00:00`);
  start.setHours(hour);
  return { date, duration, timestamp: start.getTime() + duration * 60000 };
}

const SESSIONS = [
  session('2026-10-11', 90),
  session('2026-11-10', 30),
  session('2026-12-16', 50),
  session('2026-12-21', 60),
  session('2026-12-22', 50),
  session('2026-12-23', 45, 6),
];

const BROWN = '#A0654A';
const TERRACOTTA = '#E8936A';

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
const renderStats = () => render(<StatsScreen navigation={mockNavigation} />);

describe('StatsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setStore({ sessions: SESSIONS, streak: { current: 3, longest: 31 } });
  });

  it('opens on the month with the streak, total and comparison', () => {
    const { getByText, getByLabelText, getByTestId } = renderStats();
    expect(getByText('Your Practice')).toBeTruthy();
    expect(getByLabelText('Current streak: 3 days')).toBeTruthy();
    expect(getByLabelText('Month').props.accessibilityState.selected).toBe(true);
    expect(getByText('December so far')).toBeTruthy();
    expect(getByTestId('period-total')).toHaveTextContent('3h 25m');
    expect(getByTestId('period-summary')).toHaveTextContent('2h 55m more than by this point in November');
    expect(getByText('Mornings are your anchor')).toBeTruthy();
  });

  it('switches between week, month and year', () => {
    const { getByLabelText, getByText, queryByText, getAllByTestId } = renderStats();
    fireEvent.press(getByLabelText('Week'));
    expect(getByText('This week so far')).toBeTruthy();
    expect(getAllByTestId('current-bar')).toHaveLength(3);
    fireEvent.press(getByLabelText('Year'));
    expect(getByText('2026 so far')).toBeTruthy();
    expect(queryByText('This week so far')).toBeNull();
    expect(getAllByTestId('month-bar')).toHaveLength(3);
  });

  it('uses the same two colors in all three charts', () => {
    const { getByLabelText, getByTestId, getAllByTestId } = renderStats();
    expect(getByTestId('current-line').props.stroke).toBe(BROWN);
    expect(getByTestId('previous-line').props.stroke).toBe(TERRACOTTA);
    fireEvent.press(getByLabelText('Week'));
    expect(getAllByTestId('current-bar')[0].props.fill).toBe(BROWN);
    expect(getAllByTestId('previous-bar')[0].props.fill).toBe(TERRACOTTA);
    fireEvent.press(getByLabelText('Year'));
    expect(getAllByTestId('month-bar').map((b) => b.props.fill)).toEqual([TERRACOTTA, TERRACOTTA, BROWN]);
  });

  it('moves the highlight to the month you tap, and back when tapped again', () => {
    const { getByLabelText, getByTestId, getAllByTestId, queryByLabelText } = renderStats();
    fireEvent.press(getByLabelText('Year'));
    const fills = () => getAllByTestId('month-bar').map((b) => b.props.fill);
    expect(getByTestId('month-value')).toHaveTextContent('3h');

    fireEvent.press(getByLabelText('October, 1h 30m'));
    expect(fills()).toEqual([BROWN, TERRACOTTA, TERRACOTTA]);
    expect(getByTestId('month-value')).toHaveTextContent('1h');

    fireEvent.press(getByLabelText('November, 30 min'));
    expect(fills()).toEqual([TERRACOTTA, BROWN, TERRACOTTA]);
    expect(getByTestId('month-value')).toHaveTextContent('30m');

    fireEvent.press(getByLabelText('November, 30 min'));
    expect(fills()).toEqual([TERRACOTTA, TERRACOTTA, BROWN]);
    // A month without sessions can't be tapped.
    expect(queryByLabelText(/^March/)).toBeNull();
  });

  it('fades the other days and shows both weeks for the day you tap', () => {
    const { getByLabelText, getByTestId } = renderStats();
    fireEvent.press(getByLabelText('Week'));
    // Last week's 50 minutes are only written out once Wednesday is tapped.
    expect(within(getByTestId('day-2')).queryByText('50')).toBeNull();

    const wednesday = getByLabelText('Wed, 45 min this week, 50 min last week');
    fireEvent.press(wednesday);
    expect(getByTestId('day-2').props.opacity).toBe(1);
    expect(getByTestId('day-0').props.opacity).toBeLessThan(1);
    expect(within(getByTestId('day-2')).getByText('45')).toBeTruthy();
    expect(within(getByTestId('day-2')).getByText('50')).toBeTruthy();

    fireEvent.press(wednesday);
    expect(getByTestId('day-0').props.opacity).toBe(1);
  });

  it('shows three recent sessions with their start time and links to all of them', () => {
    const { getAllByTestId, getByText } = renderStats();
    expect(getAllByTestId('session-row')).toHaveLength(3);
    expect(getByText(/^6:00\sAM$/)).toBeTruthy();
    fireEvent.press(getByText('See all 6 sessions'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Sessions');
  });

  it('keeps the week chart in minutes on days over two hours', () => {
    setStore({ sessions: [session('2026-12-22', 135)] });
    const { getByLabelText, getByText, queryByText } = renderStats();
    fireEvent.press(getByLabelText('Week'));
    expect(getByText('135')).toBeTruthy();
    expect(getByText('120')).toBeTruthy();
    expect(getByText('Minutes')).toBeTruthy();
    expect(queryByText('2h')).toBeNull();
  });

  it('lists a session that crosses midnight on the day it began', () => {
    const end = new Date('2026-12-23T00:15:00').getTime();
    setStore({ sessions: [{ date: '2026-12-23', duration: 45, timestamp: end }] });
    const { getByText } = renderStats();
    expect(getByText('Dec 22')).toBeTruthy();
    expect(getByText(/^11:30\sPM$/)).toBeTruthy();
  });

  it('compares the year with last year above the fullest month', () => {
    setStore({ sessions: [session('2025-05-01', 60), ...SESSIONS] });
    const { getByLabelText, getByTestId } = renderStats();
    fireEvent.press(getByLabelText('Year'));
    expect(getByTestId('period-summary')).toHaveTextContent('4h 25m more than by this point in 2025');
    expect(getByTestId('period-note')).toHaveTextContent('December is your fullest month, 3h 25m');
  });

  it('works with no sessions on every tab', () => {
    setStore({ sessions: [] });
    const { getByLabelText, getByText, getByTestId, queryByText } = renderStats();
    for (const tab of ['Week', 'Month', 'Year']) {
      fireEvent.press(getByLabelText(tab));
      expect(getByTestId('period-total')).toHaveTextContent('0 min');
      expect(getByTestId('review-chart')).toBeTruthy();
    }
    expect(getByText(/Patterns in your practice will show up here/)).toBeTruthy();
    expect(queryByText(/See all/)).toBeNull();
  });

  it('pressing back arrow calls navigation.goBack', () => {
    const { getByLabelText } = renderStats();
    fireEvent.press(getByLabelText('Back'));
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('SessionsScreen', () => {
  it('lists every session grouped by month', () => {
    setStore({ sessions: SESSIONS });
    const { getAllByTestId, getByText } = render(<SessionsScreen navigation={mockNavigation} />);
    expect(getAllByTestId('session-row')).toHaveLength(6);
    expect(getByText('December 2026')).toBeTruthy();
    expect(getByText('October 2026')).toBeTruthy();
  });
});
