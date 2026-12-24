// The app's language, and every text it shows. Texts live in `en.js` and `es.js`,
// which must always have the same keys.
//
// - In components: `const t = useStrings();`, so they redraw when it changes
// - Anywhere else: `getStrings()`, called when the text is needed, never kept
//
// The language has its own key in AsyncStorage, apart from the sessions.

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en';
import es from './es';
import { phoneLanguage } from './phoneLanguage';

const LANGUAGE_KEY = 'language';
const STRINGS = { en, es };

// Each language in its own words, so that anyone can find theirs.
export const LANGUAGES = [
  { id: 'es', name: 'Español' },
  { id: 'en', name: 'English' },
];

// `chosen` is false until the user has picked a language once. Until then the app
// uses the phone's. `loaded` says that storage has been read.
export const useLanguageStore = create(() => ({
  language: phoneLanguage(),
  chosen: false,
  loaded: false,
}));

export async function loadLanguage() {
  let saved = null;
  try {
    saved = await AsyncStorage.getItem(LANGUAGE_KEY);
  } catch (e) {
    console.warn('could not read the language:', e);
  }
  useLanguageStore.setState({
    loaded: true,
    ...(STRINGS[saved] && { language: saved, chosen: true }),
  });
}

export async function setLanguage(language) {
  useLanguageStore.setState({ language, chosen: true });
  try {
    await AsyncStorage.setItem(LANGUAGE_KEY, language);
  } catch (e) {
    // It still applies until the app closes, and the app asks again next time.
    console.warn('could not save the language:', e);
  }
}

export const useLanguage = () => useLanguageStore((s) => s.language);
export const useStrings = () => STRINGS[useLanguage()];
export const getStrings = () => STRINGS[useLanguageStore.getState().language];
