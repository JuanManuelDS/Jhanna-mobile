import { render, fireEvent, act } from '@testing-library/react-native';
import DownloadScreen from '../src/screens/DownloadScreen';
import useAppStore from '../src/store/useAppStore';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

const mockNavigation = { replace: jest.fn() };
const mockDownload = jest.fn();
const mockRetry = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  act(() => {
    useAppStore.setState({
      meditationsStatus: 'idle',
      meditationsCompletedCount: 0,
      meditationsTotalCount: 0,
      meditationsError: null,
      downloadMissingMeditations: mockDownload,
      retryMeditationDownloads: mockRetry,
    });
  });
});

test('auto-starts download on mount when status is idle', async () => {
  // status is already 'idle' from beforeEach
  render(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockDownload).toHaveBeenCalledTimes(1);
});

test('renders downloading progress UI', async () => {
  await act(async () => {
    useAppStore.setState({
      meditationsStatus: 'downloading',
      meditationsCompletedCount: 5,
      meditationsTotalCount: 12,
    });
  });
  const { getByTestId } = render(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(getByTestId('download-progress-text').props.children).toEqual([5, ' of ', 12]);
  expect(getByTestId('progress-bar-fill')).toBeTruthy();
});

test('renders error text and Retry button when status is failed', async () => {
  await act(async () => {
    useAppStore.setState({
      meditationsStatus: 'failed',
      meditationsError: "Couldn't download some meditations",
    });
  });
  const { getByTestId } = render(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(getByTestId('download-error-text')).toBeTruthy();
  expect(getByTestId('retry-button')).toBeTruthy();
});

test('Retry button calls retryMeditationDownloads', async () => {
  await act(async () => {
    useAppStore.setState({
      meditationsStatus: 'failed',
      meditationsError: "Couldn't download some meditations",
    });
  });
  const { getByTestId } = render(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  fireEvent.press(getByTestId('retry-button'));
  expect(mockRetry).toHaveBeenCalledTimes(1);
});

test('navigates to Home when status flips to ready', async () => {
  await act(async () => {
    useAppStore.setState({ meditationsStatus: 'downloading', meditationsTotalCount: 12 });
  });
  const { rerender } = render(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockNavigation.replace).not.toHaveBeenCalled();

  await act(async () => {
    useAppStore.setState({ meditationsStatus: 'ready' });
  });
  rerender(<DownloadScreen navigation={mockNavigation} />);
  await act(async () => {});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Home');
});
