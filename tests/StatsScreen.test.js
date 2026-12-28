import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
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
    useSafeAreaInsets: () => ({ top: 48, bottom: 0, left: 0, right: 0 }),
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
    plan: { morning: 60, evening: 17, group: 1 },
    checkIns: [],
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

  it('keeps the header clear of the status bar', () => {
    setStore({});
    const { getByTestId } = renderStats();
    expect(StyleSheet.flatten(getByTestId('screen-header').props.style).paddingTop).toBeGreaterThan(48);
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

  it('shows this month\'s scores in a calendar that follows the chosen question', () => {
    const [first, ...others] = SESSIONS.slice(-3);
    setStore({ sessions: [...SESSIONS.slice(0, 3), { ...first, ratings: { equanimity: 4, metta: 2 }, ratedAt: 1 }, ...others] });
    const { getByLabelText, getAllByTestId, getByText } = renderStats();
    expect(getByText('How it felt')).toBeTruthy();
    expect(getAllByTestId('score-day')).toHaveLength(31);
    expect(getByLabelText('Equanimity, average 4.0, 1 session').props.accessibilityState.selected).toBe(true);
    expect(getByLabelText('December 21, 4 of 5')).toBeTruthy();
    expect(getByLabelText('December 22, not scored')).toBeTruthy();
    expect(getByLabelText('December 20, no session')).toBeTruthy();

    fireEvent.press(getByLabelText('Metta, average 2.0, 1 session'));
    expect(getByLabelText('December 21, 2 of 5')).toBeTruthy();

    fireEvent.press(getByLabelText('Awareness, average none, No scores yet'));
    expect(getByLabelText('December 21, not scored')).toBeTruthy();
    expect(getByText('Barely')).toBeTruthy();
  });

  it('moves the scores between months, back to the first rating', () => {
    const rate = (s, equanimity) => ({ ...s, ratings: { equanimity }, ratedAt: 1 });
    const [october, november, ...december] = SESSIONS;
    setStore({ sessions: [october, rate(november, 2), ...december.map((s) => rate(s, 4))] });
    const { getByLabelText, getByText } = renderStats();
    expect(getByLabelText('Next month').props.accessibilityState.disabled).toBe(true);

    fireEvent.press(getByLabelText('Previous month'));
    expect(getByText('November, from the scores you give after each sit')).toBeTruthy();
    expect(getByLabelText('November 10, 2 of 5')).toBeTruthy();
    expect(getByLabelText('Equanimity, average 2.0, 1 session')).toBeTruthy();
    expect(getByText('December so far')).toBeTruthy();
    expect(getByLabelText('Previous month').props.accessibilityState.disabled).toBe(true);

    fireEvent.press(getByLabelText('Next month'));
    expect(getByLabelText('December 21, 4 of 5')).toBeTruthy();
  });

  it('falls back to a question the month has', () => {
    const [october, november, ...december] = SESSIONS;
    const old = { ...november, ratings: { focus: 2, body: 5 }, ratedAt: 1 };
    setStore({ sessions: [october, old, ...december] });
    const { getByLabelText, queryByLabelText } = renderStats();
    expect(queryByLabelText(/^Focus/)).toBeNull();
    fireEvent.press(getByLabelText('Previous month'));
    expect(getByLabelText('Focus, average 2.0, 1 session').props.accessibilityState.selected).toBe(true);
    expect(getByLabelText('November 10, 2 of 5')).toBeTruthy();
    fireEvent.press(getByLabelText('Body, average 5.0, 1 session'));
    expect(getByLabelText('November 10, 5 of 5')).toBeTruthy();
    fireEvent.press(getByLabelText('Next month'));
    expect(getByLabelText(/^Equanimity/).props.accessibilityState.selected).toBe(true);
  });

  it('opens a sit from the recent ones', () => {
    const { getAllByTestId } = renderStats();
    fireEvent.press(getAllByTestId('session-row')[0]);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Sit', { timestamp: SESSIONS.at(-1).timestamp });
  });

  describe('check-in card', () => {
    const logged = (s) => ({ ...s, log: { before: ['calm'] }, loggedAt: 1 });
    const START = session('2026-12-09', 60);

    it('waits for a first logged sit', () => {
      const { getByText, queryByLabelText } = renderStats();
      expect(getByText('The first one comes two weeks after your first logged sit.')).toBeTruthy();
      expect(queryByLabelText(/^Check-in/)).toBeNull();
      expect(getByText('Morning 60 min, evening 17 min, 1 group sitting a week')).toBeTruthy();
    });

    it('says when the next one is, and when it is ready', () => {
      setStore({ sessions: [logged(session('2026-12-10', 60)), ...SESSIONS] });
      expect(renderStats().getByText('The next one is on Dec 24')).toBeTruthy();
      setStore({ sessions: [logged(START), ...SESSIONS] });
      fireEvent.press(renderStats().getByLabelText('Check-in. Your two-week check-in is ready'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith('CheckIn');
    });
  });

  it('has no month arrows until an earlier month has ratings', () => {
    const { queryByLabelText } = renderStats();
    expect(queryByLabelText('Previous month')).toBeNull();
    expect(queryByLabelText('Next month')).toBeNull();
  });

  it('keeps the scores on the current month when the period changes', () => {
    const { getByLabelText, getByText, getAllByTestId } = renderStats();
    fireEvent.press(getByLabelText('Year'));
    expect(getByText('December, from the scores you give after each sit')).toBeTruthy();
    expect(getAllByTestId('score-day')).toHaveLength(31);
  });

  it('says how many scored sits the patterns still need', () => {
    const { getByText, queryByText } = renderStats();
    expect(getByText(/^After 5 more scored sits/)).toBeTruthy();
    expect(queryByText(/No clear pattern yet/)).toBeNull();
  });

  it('shows the clear score patterns on every tab, and folds away the rest', () => {
    const sessions = Array.from({ length: 23 }, (_, i) => {
      const morning = i % 2 === 0;
      return {
        ...session(`2026-12-${String(i + 1).padStart(2, '0')}`, 30, morning ? 7 : 20),
        ratings: { equanimity: morning ? 5 : 2, awareness: 3 },
        ratedAt: 1,
      };
    });
    setStore({ sessions });
    const { getByText, getByLabelText, queryByText } = renderStats();
    for (const tab of ['Week', 'Month', 'Year']) {
      fireEvent.press(getByLabelText(tab));
      expect(getByText('You’re more equanimous in the morning')).toBeTruthy();
    }
    expect(queryByText('Session length')).toBeNull();

    fireEvent.press(getByText(/^No clear pattern yet \(\d\)$/));
    expect(getByText('Session length')).toBeTruthy();
    expect(getByText('Needs a few more scored sits of different lengths.')).toBeTruthy();
    fireEvent.press(getByText(/^No clear pattern yet/));
    expect(queryByText('Session length')).toBeNull();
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
