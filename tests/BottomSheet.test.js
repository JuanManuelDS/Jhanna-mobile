import { Platform, Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import BottomSheet from '../src/components/BottomSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }),
}));

const originalOS = Platform.OS;
afterEach(() => {
  Platform.OS = originalOS;
});

it.each([
  ['ios', 98], // below the clock and the camera, as an iPhone has no back button
  ['android', 60],
])('on %s always leaves space above it that closes it', (os, minHeight) => {
  Platform.OS = os;
  const onClose = jest.fn();
  const { getByLabelText } = render(
    <BottomSheet title="Guided" onClose={onClose}>
      <Text>Long list</Text>
    </BottomSheet>
  );
  const space = getByLabelText('Close');
  expect(space).toHaveStyle({ minHeight });
  fireEvent.press(space);
  expect(onClose).toHaveBeenCalledTimes(1);
});
