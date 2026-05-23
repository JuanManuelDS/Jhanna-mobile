import { render, act } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import SplashScreen from '../src/screens/SplashScreen';

const mockNavigation = {
  replace: jest.fn(),
};

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

let mockHydrated = true;

jest.mock('../src/store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ hydrated: mockHydrated })),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHydrated = true;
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

// 3. Navigates when both gates pass — hydration before timer
test('navigates after 3000 ms when hydrated from the start', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});

// 4. Navigates when timer fires first, then hydration
test('navigates only after hydration when timer fires first', async () => {
  jest.useFakeTimers();
  mockHydrated = false;

  const useAppStore = require('../src/store/useAppStore').default;
  useAppStore.mockImplementation((selector) => selector({ hydrated: mockHydrated }));

  const { rerender } = render(<SplashScreen navigation={mockNavigation} />);

  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => {});
  expect(mockNavigation.replace).not.toHaveBeenCalled();

  mockHydrated = true;
  useAppStore.mockImplementation((selector) => selector({ hydrated: mockHydrated }));
  rerender(<SplashScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});

// 5. Back button — Splash uses replace (not push/navigate), so Home can't go back to it
test('uses replace (not push) for navigation so Splash is not in the back stack', async () => {
  jest.useFakeTimers();
  mockHydrated = true;
  render(<SplashScreen navigation={mockNavigation} />);
  await act(async () => { jest.advanceTimersByTime(3000); });
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalled();
  expect(mockNavigation.replace).not.toEqual(mockNavigation.navigate);
});

// 6. Reduce-motion smoke test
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
