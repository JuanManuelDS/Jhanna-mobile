import { Alert } from 'react-native';
import { getStrings } from '../i18n';

// Calls `onDone(result)` once a save has worked. If the phone couldn't write it,
// the user first chooses between trying again and going on without.
export function whenSaved(result, retry, onDone) {
  if (result.saved) {
    onDone(result);
    return;
  }
  const t = getStrings().saveAlert;
  Alert.alert(
    t.title,
    t.text,
    [
      { text: t.continue, style: 'cancel', onPress: () => onDone(result) },
      { text: t.retry, onPress: () => retry().then((next) => whenSaved(next, retry, onDone)) },
    ],
    { cancelable: false }
  );
}
