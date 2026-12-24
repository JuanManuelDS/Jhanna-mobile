import { Alert } from 'react-native';

// Calls `onDone(result)` once a save has worked. If the phone couldn't write it,
// the user first chooses between trying again and going on without.
export function whenSaved(result, retry, onDone) {
  if (result.saved) {
    onDone(result);
    return;
  }
  Alert.alert(
    'Session not saved',
    "Your phone couldn't save this session. Free up some storage and try again before closing the app.",
    [
      { text: 'Continue', style: 'cancel', onPress: () => onDone(result) },
      { text: 'Try again', onPress: () => retry().then((next) => whenSaved(next, retry, onDone)) },
    ],
    { cancelable: false }
  );
}
