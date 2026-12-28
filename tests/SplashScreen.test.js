import { render, act } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import SplashScreen from '../src/screens/SplashScreen';
import { useLanguageStore } from '../src/i18n';

const mockNavigation = {
  replace: jest.fn(),
};

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

let mockHydrated = true;
let mockMeditationsCheckDone = true;
let mockMeditationsReady = true;
const mockCheckMeditationFiles = jest.fn();

jest.mock('../src/store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) =>
    selector({
      hydrated: mockHydrated,
      meditationsCheckDone: mockMeditationsCheckDone,
      meditationsReady: mockMeditationsReady,
      checkMeditationFiles: mockCheckMeditationFiles,
    })
  ),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHydrated = true;
  mockMeditationsCheckDone = true;
  mockMeditationsReady = true;
  useLanguageStore.setState({ language: 'en', chosen: true, loaded: true });
  jest.useRealTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() });
});

// 1. Renders logo, wordmark, subtitle
test('renders the logo, wordmark, and subtitle', async () => {
  const { getByText, getByTestId } = render(
    <SplashScreen navigation={mockNavigation} />
  );
  await act(async () => {});
  getByText('JHANNA');
  getByText('Meditation Timer');
  getByTestId('splash-radiant-logo');
});

// 2. Does not navigate before 3000 ms
test('does not navigate before 3000 ms', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {
    jest.advanceTimersByTime(2999);
  });
  expect(mockNavigation.replace).not.toHaveBeenCalled();
});

// 3. Navigates to Home when all gates pass and meditation files are ready
test('navigates to Home after 3000 ms when hydrated and meditations are ready', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  mockMeditationsCheckDone = true;
  mockMeditationsReady = true;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});

// 4. Navigates to Download when meditations are not ready
test('navigates to Download when meditationsCheckDone=true and meditationsReady=false', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  mockMeditationsCheckDone = true;
  mockMeditationsReady = false;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Download');
});

// 5. Does not navigate when meditationsCheckDone is false (file check still in flight)
test('does not navigate until meditationsCheckDone is true', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  mockMeditationsCheckDone = false;

  const useAppStore = require('../src/store/useAppStore').default;
  useAppStore.mockImplementation((selector) =>
    selector({
      hydrated: mockHydrated,
      meditationsCheckDone: mockMeditationsCheckDone,
      meditationsReady: mockMeditationsReady,
      checkMeditationFiles: mockCheckMeditationFiles,
    })
  );

  const { rerender } = render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => { jest.advanceTimersByTime(3000); });
  await act(async () => {});
  expect(mockNavigation.replace).not.toHaveBeenCalled();

  mockMeditationsCheckDone = true;
  mockMeditationsReady = true;
  useAppStore.mockImplementation((selector) =>
    selector({
      hydrated: mockHydrated,
      meditationsCheckDone: mockMeditationsCheckDone,
      meditationsReady: mockMeditationsReady,
      checkMeditationFiles: mockCheckMeditationFiles,
    })
  );
  rerender(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});

// 6. Navigates when timer fires first, then hydration
test('navigates only after hydration when timer fires first', async () => {
  jest.useFakeTimers();
  mockHydrated = false;

  const useAppStore = require('../src/store/useAppStore').default;
  useAppStore.mockImplementation((selector) =>
    selector({
      hydrated: mockHydrated,
      meditationsCheckDone: mockMeditationsCheckDone,
      meditationsReady: mockMeditationsReady,
      checkMeditationFiles: mockCheckMeditationFiles,
    })
  );

  const { rerender } = render(<SplashScreen navigation={mockNavigation} />);

  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => {});
  expect(mockNavigation.replace).not.toHaveBeenCalled();

  mockHydrated = true;
  useAppStore.mockImplementation((selector) =>
    selector({
      hydrated: mockHydrated,
      meditationsCheckDone: mockMeditationsCheckDone,
      meditationsReady: mockMeditationsReady,
      checkMeditationFiles: mockCheckMeditationFiles,
    })
  );
  rerender(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});

// 7. Back button — Splash uses replace, so the Download/Home screen can't go back to it
test('uses replace (not push) for navigation so Splash is not in the back stack', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => { jest.advanceTimersByTime(3000); });
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalled();
  expect(mockNavigation.replace).not.toEqual(mockNavigation.navigate);
});

// 8. Reduce-motion smoke test
test('renders correctly with reduce motion enabled', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const { getByText, getByTestId } = render(
    <SplashScreen navigation={mockNavigation} />
  );
  await act(async () => {});
  getByText('JHANNA');
  getByText('Meditation Timer');
  getByTestId('splash-radiant-logo');
});

// 9. checkMeditationFiles is called on mount
test('calls checkMeditationFiles on mount', async () => {
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockCheckMeditationFiles).toHaveBeenCalledTimes(1);
});

// 10. The language question comes before the download, and before Home for whoever
// already had the app
test.each([true, false])('asks for the language if it was never chosen (files ready: %s)', async (ready) => {
  jest.useFakeTimers();
  mockMeditationsReady = ready;
  useLanguageStore.setState({ chosen: false });
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => { jest.advanceTimersByTime(3000); });
  await act(async () => {});
  expect(mockNavigation.replace.mock.calls).toEqual([['Language']]);
});

// 11. Without this it could ask someone who has already chosen
test('waits until the saved language has been read', async () => {
  jest.useFakeTimers();
  useLanguageStore.setState({ chosen: false, loaded: false });
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(mockNavigation.replace).not.toHaveBeenCalled();
  await act(async () => { useLanguageStore.setState({ chosen: true, loaded: true }); });
  expect(mockNavigation.replace.mock.calls).toEqual([['Home']]);
});
