import { Alert, ScrollView, TextInput } from 'react-native';
import { render, fireEvent, act, within } from '@testing-library/react-native';
import HomeScreen from '../src/screens/HomeScreen';
import { SavedTimerTile } from '../src/components/TimerTile';
import { getStrings } from '../src/i18n';

jest.mock('../src/utils/predefinedMeditations', () => {
  const actual = jest.requireActual('../src/utils/predefinedMeditations');
  return {
    ...actual,
    // Default to a never-resolving promise so tests that don't await it
    // don't trigger uncontrolled setState. Override per-test as needed.
    getPredefinedAudioDurationMs: jest.fn(() => new Promise(() => {})),
  };
});

const {
  getPredefinedAudioDurationMs,
  _resetPredefinedAudioDurationCache,
} = require('../src/utils/predefinedMeditations');

const mockScreen = { height: 763 };
const mockNavigation = { navigate: jest.fn() };

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...rest }) =>
      React.createElement(View, rest, children),
    SafeAreaProvider: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: mockScreen.height }),
  };
});

const mockUpdateSettings = jest.fn();
const mockUpdateSessionDefaults = jest.fn();

const mockAddTimer = jest.fn();
const mockAddSession = jest.fn();
const mockUpdateTimer = jest.fn();
const mockDeleteTimer = jest.fn();

const MORNING = {
  id: 'morning',
  name: 'Morning',
  prepSeconds: 60,
  meditationTime: 60,
  startBell: 'Aguda',
  endBell: 'Grave',
};
const NIGHT = {
  id: 'night',
  name: 'Night',
  prepSeconds: 30,
  meditationTime: 20,
  startBell: 'Suave',
  endBell: 'None',
};

const mockStoreOverrides = { current: {} };

jest.mock('../src/store/useAppStore', () => {
  const baseStore = {
    sessions: [],
    checkIns: [],
    streak: { current: 14, longest: 31 },
    settings: {
      prepSeconds: 60,
      meditationTime: 10,
      startBell: 'Aguda',
      endBell: 'Grave',
    },
    sessionDefaults: { lastPredefinedId: null, lastTimerId: null },
    savedTimers: [],
    hydrated: true,
    hydrate: jest.fn(),
    updateSettings: (...args) => mockUpdateSettings(...args),
    updateSessionDefaults: (...args) => mockUpdateSessionDefaults(...args),
    addTimer: (...args) => mockAddTimer(...args),
    updateTimer: (...args) => mockUpdateTimer(...args),
    deleteTimer: (...args) => mockDeleteTimer(...args),
    commitCompletedSession: jest.fn(),
    addSession: (...args) => mockAddSession(...args),
  };
  return {
    __esModule: true,
    default: jest.fn((selector) => selector({ ...baseStore, ...mockStoreOverrides.current })),
  };
});

jest.mock('../src/hooks/useBells', () => ({
  useBells: () => ({ playStartBell: jest.fn(), playEndBell: jest.fn() }),
  playBellPreview: jest.fn(),
  stopBellPreview: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockStoreOverrides.current = {};
  mockScreen.height = 763;
  _resetPredefinedAudioDurationCache();
  // Reset the mock to a never-resolving promise so the default behavior
  // does not trigger uncontrolled setState in tests that don't await it.
  getPredefinedAudioDurationMs.mockImplementation(() => new Promise(() => {}));
});

describe('HomeScreen', () => {
  it('renders without crashing', () => {
    const { toJSON } = render(<HomeScreen navigation={mockNavigation} />);
    expect(toJSON()).toBeTruthy();
  });

  it('renders the streak badge with store count and label', () => {
    const { getByText } = render(<HomeScreen navigation={mockNavigation} />);
    expect(getByText('14')).toBeTruthy();
    expect(getByText('day streak')).toBeTruthy();
  });

  it('puts a dot on the Statistics button when a check-in is ready', () => {
    const logged = (daysAgo) => {
      const timestamp = Date.now() - daysAgo * 86400000;
      return { date: '2026-12-01', duration: 10, timestamp, log: { before: ['calm'] }, loggedAt: 1 };
    };
    mockStoreOverrides.current = { sessions: [logged(3)] };
    const early = render(<HomeScreen navigation={{ navigate: jest.fn() }} />);
    expect(early.queryByTestId('check-in-dot')).toBeNull();
    early.unmount();
    mockStoreOverrides.current = { sessions: [logged(15)] };
    const ready = render(<HomeScreen navigation={{ navigate: jest.fn() }} />);
    expect(ready.getByTestId('check-in-dot')).toBeTruthy();
    expect(ready.getByLabelText('Statistics, Check-in ready')).toBeTruthy();
  });

  it('renders a pressable Statistics button', () => {
    const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
    const btn = getByLabelText('Statistics');
    expect(btn).toBeTruthy();
    fireEvent.press(btn);
  });

  it('adds a past meditation and shows the complete screen for it', async () => {
    mockAddSession.mockResolvedValue({ saved: true, streak: { current: 15 }, timestamp: 123 });
    const { getByLabelText, queryByText } = render(<HomeScreen navigation={mockNavigation} />);
    fireEvent.press(getByLabelText('Add a past meditation'));
    fireEvent.press(getByLabelText('Yesterday'));
    await act(async () => {
      fireEvent.press(getByLabelText('Add'));
    });
    expect(mockAddSession).toHaveBeenCalledWith(expect.objectContaining({ duration: 30 }));
    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      'Complete',
      expect.objectContaining({ duration: 30, streakCount: 15, sessionTimestamp: 123 })
    );
    expect(queryByText('Add a meditation')).toBeNull();
  });

  describe('saved timers', () => {
    it('invites you to save a first timer, and Begin uses the last custom times', () => {
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      expect(getByLabelText('Save your first timer')).toBeTruthy();
      fireEvent.press(getByLabelText('Begin 10 min'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith('Session', {
        prepSeconds: 60,
        meditationTime: 10,
        startBell: 'Aguda',
        endBell: 'Grave',
      });
    });

    it.each([
      [763, 4, false],
      [763, 5, true],
      [600, 2, false],
      [600, 3, true],
    ])('on a %i high screen, %i timers scroll: %s', (height, count, scrolls) => {
      mockScreen.height = height;
      mockStoreOverrides.current = {
        savedTimers: Array.from({ length: count }, (_, i) => ({ ...MORNING, id: `t${i}` })),
      };
      const { UNSAFE_getByType } = render(<HomeScreen navigation={mockNavigation} />);
      expect(UNSAFE_getByType(ScrollView).props.scrollEnabled).toBe(scrolls);
    });

    it.each([
      [1, [true]],
      [2, [false, false]],
      [3, [false, false, true]],
    ])('with %i timers, only one alone in its row is wide', (count, expected) => {
      mockStoreOverrides.current = {
        savedTimers: Array.from({ length: count }, (_, i) => ({ ...MORNING, id: `t${i}` })),
      };
      const { UNSAFE_getAllByType } = render(<HomeScreen navigation={mockNavigation} />);
      expect(UNSAFE_getAllByType(SavedTimerTile).map((t) => t.props.wide)).toEqual(expected);
    });

    it('selects a tapped timer', () => {
      mockStoreOverrides.current = { savedTimers: [MORNING, NIGHT] };
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(getByLabelText('Night, 20 min'));
      expect(mockUpdateSessionDefaults).toHaveBeenCalledWith({ lastTimerId: 'night' });
    });

    it('begins the selected timer with its own preparation and bells', () => {
      mockStoreOverrides.current = {
        savedTimers: [MORNING, NIGHT],
        sessionDefaults: { lastPredefinedId: null, lastTimerId: 'night' },
      };
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      expect(getByLabelText('Night, 20 min').props.accessibilityState.selected).toBe(true);
      fireEvent.press(getByLabelText('Begin Night, 20 min'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith('Session', {
        prepSeconds: 30,
        meditationTime: 20,
        startBell: 'Suave',
        endBell: 'None',
      });
    });

    it('saves a new timer, including a time still being typed', () => {
      const { getByLabelText, getByTestId, queryByLabelText } = render(
        <HomeScreen navigation={mockNavigation} />
      );
      fireEvent.press(getByLabelText('New timer'));
      expect(getByLabelText('Save').props.accessibilityState.disabled).toBe(true);
      fireEvent.changeText(getByLabelText('Timer name'), '  Lunch ');
      fireEvent.press(getByLabelText('Edit Meditation'));
      fireEvent.changeText(
        within(getByTestId('meditation-picker')).UNSAFE_getByType(TextInput),
        '45'
      );
      fireEvent.press(getByLabelText('Save'));
      expect(mockAddTimer).toHaveBeenCalledWith({
        name: 'Lunch',
        prepSeconds: 60,
        meditationTime: 45,
        startBell: 'Aguda',
        endBell: 'Grave',
      });
      expect(queryByLabelText('Timer name')).toBeNull();
    });

    it('edits a timer', () => {
      mockStoreOverrides.current = { savedTimers: [MORNING] };
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(getByLabelText('Edit Morning'));
      fireEvent.press(getByLabelText('Increase Meditation'));
      fireEvent.press(getByLabelText('Save'));
      const { id, ...values } = MORNING;
      expect(mockUpdateTimer).toHaveBeenCalledWith(id, { ...values, meditationTime: 61 });
    });

    it('deletes a timer only after confirming', () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      mockStoreOverrides.current = { savedTimers: [MORNING] };
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(getByLabelText('Edit Morning'));
      fireEvent.press(getByLabelText('Delete'));
      expect(mockDeleteTimer).not.toHaveBeenCalled();
      const buttons = alert.mock.calls[0][2];
      act(() => buttons.find((b) => b.text === 'Delete').onPress());
      expect(mockDeleteTimer).toHaveBeenCalledWith('morning');
      alert.mockRestore();
    });
  });

  describe('custom timer', () => {
    it('begins once and remembers the times', () => {
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(getByLabelText('Custom'));
      expect(getByLabelText('Beginning bell: Sharp')).toBeTruthy();
      expect(getByLabelText('Finishing bell: Deep')).toBeTruthy();
      fireEvent.press(getByLabelText('Increase Meditation'));
      fireEvent.press(getByLabelText('Begin once'));
      const values = {
        prepSeconds: 60,
        meditationTime: 11,
        startBell: 'Aguda',
        endBell: 'Grave',
      };
      expect(mockUpdateSettings).toHaveBeenCalledWith(values);
      expect(mockNavigation.navigate).toHaveBeenCalledWith('Session', values);
      expect(mockAddTimer).not.toHaveBeenCalled();
    });

    it('keeps the chosen times when saved as a timer', () => {
      const { getByLabelText } = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(getByLabelText('Custom'));
      fireEvent.press(getByLabelText('Increase Meditation'));
      fireEvent.press(getByLabelText('Save as timer'));
      fireEvent.changeText(getByLabelText('Timer name'), 'Lunch');
      fireEvent.press(getByLabelText('Save'));
      expect(mockAddTimer).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Lunch', meditationTime: 11 })
      );
    });
  });

  describe('guided meditations', () => {
    const openGuided = (lastPredefinedId = null) => {
      mockStoreOverrides.current = { sessionDefaults: { lastPredefinedId, lastTimerId: null } };
      const view = render(<HomeScreen navigation={mockNavigation} />);
      fireEvent.press(view.getByLabelText('Guided'));
      return view;
    };

    it('Begin is disabled when nothing is selected', () => {
      const { getByLabelText } = openGuided();
      expect(getByLabelText('Begin Session').props.accessibilityState.disabled).toBe(true);
    });

    it('remembers the tapped meditation, and tapping it again deselects it', () => {
      const first = openGuided();
      fireEvent.press(first.getByLabelText('Day 1 Chantings'));
      expect(mockUpdateSessionDefaults).toHaveBeenLastCalledWith({ lastPredefinedId: 'day-1' });
      first.unmount();

      const second = openGuided('day-1');
      fireEvent.press(second.getByLabelText('Day 1 Chantings'));
      expect(mockUpdateSessionDefaults).toHaveBeenLastCalledWith({ lastPredefinedId: null });
    });

    it('Day 1 begins a 60 min session with the chanting at the end', async () => {
      getPredefinedAudioDurationMs.mockResolvedValue(33 * 60 * 1000);
      const { getByLabelText } = openGuided('day-1');
      await act(async () => {
        fireEvent.press(getByLabelText('Begin Session'));
      });
      expect(mockNavigation.navigate).toHaveBeenCalledWith('Session', {
        prepSeconds: 15,
        meditationTime: 60,
        predefined: {
          id: 'day-1',
          kind: 'day',
          endsWithAudio: false,
          audioDurationSec: 33 * 60,
          audioStartOffsetSec: 27 * 60,
        },
      });
    });

    it('Short Instructions lasts as long as its audio', async () => {
      getPredefinedAudioDurationMs.mockResolvedValue(7 * 60 * 1000);
      const { getByLabelText } = openGuided('short-instructions');
      await act(async () => {
        fireEvent.press(getByLabelText('Begin Session'));
      });
      expect(mockNavigation.navigate).toHaveBeenCalledWith('Session', {
        prepSeconds: 15,
        meditationTime: 7,
        predefined: expect.objectContaining({
          id: 'short-instructions',
          kind: 'short',
          endsWithAudio: true,
          audioStartOffsetSec: 0,
        }),
      });
    });

    it('treats a stored meditation that no longer exists as no selection', () => {
      const { getByLabelText } = openGuided('legacy-id');
      expect(getByLabelText('Begin Session').props.accessibilityState.disabled).toBe(true);
      expect(mockUpdateSessionDefaults).toHaveBeenCalledWith({ lastPredefinedId: null });
    });
  });

  describe('greeting', () => {
    const getGreeting = getStrings().home.greeting;

    it('returns morning before noon', () => {
      expect(getGreeting(8)).toBe('Good morning,');
      expect(getGreeting(0)).toBe('Good morning,');
      expect(getGreeting(11)).toBe('Good morning,');
    });

    it('returns afternoon between 12 and 16', () => {
      expect(getGreeting(12)).toBe('Good afternoon,');
      expect(getGreeting(16)).toBe('Good afternoon,');
    });

    it('returns evening from 17 onwards', () => {
      expect(getGreeting(17)).toBe('Good evening,');
      expect(getGreeting(20)).toBe('Good evening,');
      expect(getGreeting(23)).toBe('Good evening,');
    });

    it('selects greeting based on the device hour at render time', () => {
      const cases = [
        [8, /Good morning,/],
        [13, /Good afternoon,/],
        [20, /Good evening,/],
      ];
      for (const [hour, pattern] of cases) {
        const spy = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(hour);
        const { queryAllByText, unmount } = render(<HomeScreen navigation={mockNavigation} />);
        expect(queryAllByText(pattern).length).toBeGreaterThan(0);
        unmount();
        spy.mockRestore();
      }
    });
  });
});
