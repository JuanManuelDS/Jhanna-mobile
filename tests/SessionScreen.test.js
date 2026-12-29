import { render, fireEvent, act } from '@testing-library/react-native';
import { Alert, Modal, Platform, StyleSheet } from 'react-native';
import SessionScreen from '../src/screens/SessionScreen';
import SessionControls from '../src/components/SessionControls';

Platform.OS = 'android';

const mockRoute = { params: { prepTime: 0, meditationTime: 10 } };

const mockNavigation = {
  replace: jest.fn(),
  popToTop: jest.fn(),
};

const mockCommitCompletedSession = jest.fn(() =>
  Promise.resolve({ saved: true, streak: { current: 1, longest: 1 } })
);

const mockRetrySaveSessions = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

jest.mock('../src/store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) =>
    selector({
      commitCompletedSession: mockCommitCompletedSession,
      retrySaveSessions: mockRetrySaveSessions,
    })
  ),
}));

// Mock the entire session service — we test it separately
const mockSessionStart = jest.fn(() => Promise.resolve());
const mockSessionPause = jest.fn(() => Promise.resolve());
const mockSessionResume = jest.fn(() => Promise.resolve());
const mockSessionStop = jest.fn(() => Promise.resolve());
const mockSessionUpdatePhase = jest.fn();

jest.mock('../src/services/sessionService', () => ({
  start: (...args) => mockSessionStart(...args),
  pause: (...args) => mockSessionPause(...args),
  resume: (...args) => mockSessionResume(...args),
  stop: (...args) => mockSessionStop(...args),
  updatePhase: (...args) => mockSessionUpdatePhase(...args),
}));

// Mock useSessionClock — returns a controllable elapsed value
let mockElapsedSec = 0;
jest.mock('../src/hooks/useSessionClock', () => ({
  useSessionClock: jest.fn(() => mockElapsedSec),
}));

const mockPlayStartBell = jest.fn();
const mockPlayEndBell = jest.fn();
jest.mock('../src/hooks/useBells', () => ({
  useBells: jest.fn(() => ({
    playStartBell: mockPlayStartBell,
    playEndBell: mockPlayEndBell,
  })),
}));

let lastPredefinedAudioCall = null;
jest.mock('../src/hooks/usePredefinedAudio', () => ({
  usePredefinedAudio: jest.fn((args) => {
    lastPredefinedAudioCall = args;
  }),
}));

jest.mock('../src/components/CircularTimer', () => 'CircularTimer');
jest.mock('../src/components/PhaseLabel', () => 'PhaseLabel');
jest.mock('../src/components/PhaseDots', () => 'PhaseDots');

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

beforeEach(() => {
  jest.clearAllMocks();
  lastPredefinedAudioCall = null;
  mockElapsedSec = 0;
  mockCommitCompletedSession.mockResolvedValue({
    saved: true,
    streak: { current: 1, longest: 1 },
  });
});

describe('SessionScreen', () => {
  it('calls sessionService.start on mount with correct session params', async () => {
    render(<SessionScreen route={mockRoute} navigation={mockNavigation} />);
    await act(async () => {});
    expect(mockSessionStart).toHaveBeenCalledTimes(1);
    expect(mockSessionStart).toHaveBeenCalledWith(
      expect.objectContaining({ medSec: 600, isPredefined: false })
    );
  });

  it('passes both chosen bells to sessionService.start', async () => {
    const route = { params: { ...mockRoute.params, startBell: 'None', endBell: 'Grave' } };
    render(<SessionScreen route={route} navigation={mockNavigation} />);
    await act(async () => {});
    expect(mockSessionStart).toHaveBeenCalledWith(
      expect.objectContaining({ startBell: 'None', endBell: 'Grave' })
    );
  });

  it('Pause button toggles label between Pause and Resume', () => {
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    expect(getByLabelText('Pause')).toBeTruthy();
    fireEvent.press(getByLabelText('Pause'));
    expect(getByLabelText('Resume')).toBeTruthy();
    fireEvent.press(getByLabelText('Resume'));
    expect(getByLabelText('Pause')).toBeTruthy();
  });

  it('Pause calls sessionService.pause; Resume calls sessionService.resume', () => {
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Pause'));
    expect(mockSessionPause).toHaveBeenCalledTimes(1);
    fireEvent.press(getByLabelText('Resume'));
    expect(mockSessionResume).toHaveBeenCalledTimes(1);
  });

  it('Stop while running opens confirmation modal', () => {
    const { getByLabelText, getByText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    expect(getByText('End Session?')).toBeTruthy();
  });

  it('Stop calls sessionService.pause to freeze the timer', () => {
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    expect(mockSessionPause).toHaveBeenCalledTimes(1);
  });

  it('Continue closes modal and calls sessionService.resume', () => {
    const { getByLabelText, queryByText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Continue'));
    expect(queryByText('End Session?')).toBeNull();
    expect(mockSessionResume).toHaveBeenCalledTimes(1);
  });

  it('Tapping the backdrop behaves identically to Continue', () => {
    const { getByLabelText, queryByText, getByTestId } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByTestId('modal-backdrop'));
    expect(queryByText('End Session?')).toBeNull();
    expect(mockSessionResume).toHaveBeenCalledTimes(1);
  });

  it('Rapid double-tap Save Session calls commitCompletedSession exactly once', async () => {
    // Give some elapsed time so we are past prep
    mockElapsedSec = 5;
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Save Session'));
    fireEvent.press(getByLabelText('Save Session'));

    await act(async () => {});

    expect(mockCommitCompletedSession).toHaveBeenCalledTimes(1);
    expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  });

  it('warns when the session could not be saved, and Try again saves it', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockCommitCompletedSession.mockResolvedValue({ saved: false, timestamp: 123, streak: { current: 1, longest: 1 } });
    mockRetrySaveSessions.mockResolvedValue({ saved: true, streak: { current: 4, longest: 4 } });
    mockElapsedSec = 5;
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Save Session'));
    await act(async () => {});

    expect(alert).toHaveBeenCalledWith('Session not saved', expect.any(String), expect.any(Array), expect.any(Object));
    expect(mockNavigation.replace).not.toHaveBeenCalled();

    const tryAgain = alert.mock.calls[0][2].find((b) => b.text === 'Try again');
    await act(async () => tryAgain.onPress());
    expect(mockNavigation.replace).toHaveBeenCalledWith('Complete', expect.objectContaining({ streakCount: 4 }));
    alert.mockRestore();
  });

  it('Save Session calls sessionService.stop', async () => {
    mockElapsedSec = 5;
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Save Session'));
    await act(async () => {});
    expect(mockSessionStop).toHaveBeenCalled();
  });

  it('Stopping while already paused leaves session paused after Continue', () => {
    const { getByLabelText, queryByText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Pause'));
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Continue'));
    expect(getByLabelText('Resume')).toBeTruthy();
    expect(queryByText('End Session?')).toBeNull();
    // Continue should NOT call resume because session was already paused before stop
    expect(mockSessionResume).not.toHaveBeenCalled();
  });

  it('Discard Session opens the discard confirmation modal', () => {
    const { getByLabelText, getByText, queryByText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Discard Session'));
    expect(queryByText('End Session?')).toBeNull();
    expect(getByText('Discard session?')).toBeTruthy();
  });

  it('Keep it returns to the stop confirmation modal without saving', () => {
    mockElapsedSec = 5;
    const { getByLabelText, getByText, queryByText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Discard Session'));
    fireEvent.press(getByLabelText('Keep it'));

    expect(queryByText('Discard session?')).toBeNull();
    expect(getByText('End Session?')).toBeTruthy();
    expect(mockCommitCompletedSession).not.toHaveBeenCalled();
    expect(mockNavigation.popToTop).not.toHaveBeenCalled();
  });

  it('Discard calls sessionService.stop, navigates home, and never saves the session', async () => {
    mockElapsedSec = 5;
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Discard Session'));
    fireEvent.press(getByLabelText('Discard'));
    await act(async () => {});

    expect(mockSessionStop).toHaveBeenCalled();
    expect(mockNavigation.popToTop).toHaveBeenCalledTimes(1);
    expect(mockCommitCompletedSession).not.toHaveBeenCalled();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('Rapid double-tap Discard triggers teardown exactly once', async () => {
    mockElapsedSec = 5;
    const { getByLabelText } = render(
      <SessionScreen route={mockRoute} navigation={mockNavigation} />
    );
    fireEvent.press(getByLabelText('Stop'));
    fireEvent.press(getByLabelText('Discard Session'));
    fireEvent.press(getByLabelText('Discard'));
    fireEvent.press(getByLabelText('Discard'));
    await act(async () => {});

    expect(mockSessionStop).toHaveBeenCalledTimes(1);
    expect(mockNavigation.popToTop).toHaveBeenCalledTimes(1);
  });
});

describe('SessionScreen — predefined sessions', () => {
  const predefinedRoute = (overrides = {}) => ({
    params: {
      prepSeconds: 0,
      meditationTime: 60,
      predefined: {
        id: 'day-1',
        kind: 'day',
        audio: {},
        audioDurationSec: 33 * 60,
        audioStartOffsetSec: 27 * 60,
        endsWithAudio: false,
        ...overrides,
      },
    },
  });

  it('does NOT start bell triggers for predefined sessions', async () => {
    render(<SessionScreen route={predefinedRoute()} navigation={mockNavigation} />);
    await act(async () => {});
    expect(mockSessionStart).toHaveBeenCalledWith(
      expect.objectContaining({ isPredefined: true })
    );
  });

  it('does not invoke start or end bell hooks during prep → meditation transition', async () => {
    const route = {
      params: {
        prepSeconds: 1,
        meditationTime: 60,
        predefined: {
          id: 'day-1',
          kind: 'day',
          audio: {},
          audioDurationSec: 30 * 60,
          audioStartOffsetSec: 30 * 60,
          endsWithAudio: false,
        },
      },
    };
    const { rerender } = render(<SessionScreen route={route} navigation={mockNavigation} />);

    // Simulate crossing the prep→meditation boundary
    mockElapsedSec = 2;
    const { useSessionClock } = require('../src/hooks/useSessionClock');
    useSessionClock.mockReturnValue(2);

    rerender(<SessionScreen route={route} navigation={mockNavigation} />);
    await act(async () => {});

    expect(mockPlayStartBell).not.toHaveBeenCalled();
    expect(mockPlayEndBell).not.toHaveBeenCalled();
  });

  it('passes predefined props to usePredefinedAudio without an onAudioEnd handler', () => {
    render(<SessionScreen route={predefinedRoute()} navigation={mockNavigation} />);
    expect(lastPredefinedAudioCall).toBeTruthy();
    expect(lastPredefinedAudioCall.predefined).toEqual(
      expect.objectContaining({ id: 'day-1', kind: 'day' })
    );
    expect(lastPredefinedAudioCall.onAudioEnd).toBeUndefined();
  });

  it('Short Instructions also runs without onAudioEnd (no auto-complete on audio end)', () => {
    render(
      <SessionScreen
        route={predefinedRoute({
          id: 'short-instructions',
          kind: 'short',
          audioDurationSec: 7 * 60,
          audioStartOffsetSec: 0,
          endsWithAudio: true,
        })}
        navigation={mockNavigation}
      />
    );
    expect(lastPredefinedAudioCall).toBeTruthy();
    expect(lastPredefinedAudioCall.onAudioEnd).toBeUndefined();
  });
});

describe('SessionControls styling', () => {
  it('Pause button is a terracotta circle with a shadow; Stop is a smaller bordered circle', () => {
    const { getByLabelText, getByTestId } = render(
      <SessionControls
        isRunning={true}
        onPauseResume={jest.fn()}
        onStop={jest.fn()}
      />
    );

    const pauseBtn = getByLabelText('Pause');

    const resolveStyle = (styleOrFn) => {
      const raw = typeof styleOrFn === 'function' ? styleOrFn({ pressed: false }) : styleOrFn;
      return StyleSheet.flatten(Array.isArray(raw) ? raw.filter(Boolean) : raw);
    };

    // Shadow lives on the Pressable itself
    const pauseShadowStyle = resolveStyle(pauseBtn.props.style);
    expect(pauseShadowStyle.shadowColor).toBe('#E8936A');
    expect(pauseShadowStyle.borderRadius).toBe(46);

    // Background/border live on the inner View (Pressable strips backgroundColor
    // under NativeWind's cssInterop, so visuals must live one level down)
    const pauseInner = resolveStyle(getByTestId('pause-button-inner').props.style);
    expect(pauseInner.backgroundColor).toBe('#E8936A');
    expect(pauseInner.borderRadius).toBe(46);

    const stopInner = resolveStyle(getByTestId('stop-button-inner').props.style);
    expect(stopInner.borderRadius).toBe(32);
    expect(stopInner.borderColor).toBe('rgba(200,169,110,0.35)');
  });
});

describe('switching between the stop and discard modals on iOS', () => {
  beforeEach(() => {
    Platform.OS = 'ios';
    mockElapsedSec = 90;
    jest.clearAllMocks();
  });
  afterEach(() => {
    Platform.OS = 'android';
  });

  const openModals = (screen) =>
    screen.UNSAFE_getAllByType(Modal).filter((m) => m.props.visible).length;
  // iOS reports that the closing modal is gone.
  const finishClosing = (screen) =>
    act(() => screen.UNSAFE_getAllByType(Modal)[0].props.onDismiss());

  it('opens each one only after the other is gone, and the session can still be saved', async () => {
    const screen = render(<SessionScreen route={mockRoute} navigation={mockNavigation} />);
    fireEvent.press(screen.getByLabelText('Stop'));
    fireEvent.press(screen.getByLabelText('Discard Session'));
    expect(openModals(screen)).toBe(0);
    finishClosing(screen);
    expect(screen.getByText('Discard session?')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Keep it'));
    expect(openModals(screen)).toBe(0);
    finishClosing(screen);
    fireEvent.press(screen.getByLabelText('Save Session'));
    await act(async () => {});
    expect(mockCommitCompletedSession).toHaveBeenCalledWith({ durationMinutes: 1 });
  });

  it('Continue closes the modal and opens nothing', () => {
    const screen = render(<SessionScreen route={mockRoute} navigation={mockNavigation} />);
    fireEvent.press(screen.getByLabelText('Stop'));
    fireEvent.press(screen.getByLabelText('Continue'));
    finishClosing(screen);
    expect(openModals(screen)).toBe(0);
  });

  it('Stop still opens its modal if iOS never reports the previous one closed', () => {
    const screen = render(<SessionScreen route={mockRoute} navigation={mockNavigation} />);
    fireEvent.press(screen.getByLabelText('Stop'));
    fireEvent.press(screen.getByLabelText('Discard Session'));
    fireEvent.press(screen.getByLabelText('Stop'));
    expect(screen.getByText('End Session?')).toBeTruthy();
    finishClosing(screen);
    expect(openModals(screen)).toBe(1);
  });
});
