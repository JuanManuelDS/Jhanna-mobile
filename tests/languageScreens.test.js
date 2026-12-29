// The real screens with the real store, to see that all their texts change.
import { render, fireEvent, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from '../src/i18n/en';
import es from '../src/i18n/es';
import { useLanguageStore } from '../src/i18n';
import CompleteScreen from '../src/screens/CompleteScreen';
import DownloadScreen from '../src/screens/DownloadScreen';
import HomeScreen from '../src/screens/HomeScreen';
import LanguageScreen from '../src/screens/LanguageScreen';
import SessionScreen from '../src/screens/SessionScreen';
import SessionsScreen from '../src/screens/SessionsScreen';
import SplashScreen from '../src/screens/SplashScreen';
import StatsScreen from '../src/screens/StatsScreen';
import useAppStore from '../src/store/useAppStore';

jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...rest }) => React.createElement(View, rest, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), popToTop: jest.fn(), reset: jest.fn() };

const TODAY = new Date();
const session = (daysAgo, hour, ratings, extra) => {
  const end = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - daysAgo, hour, 30);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  return { date: iso, duration: 30, timestamp: end.getTime(), ratings, ratedAt: 1, ...extra };
};
// Enough scores for clear patterns. Some also have the old questions, which "How it felt" shows.
const SESSIONS = Array.from({ length: 40 }, (_, i) => {
  const old = i % 4 < 2 ? { focus: 3, body: 3, metta: 4 } : {};
  return i % 2
    ? session(i + 1, 7, { equanimity: 5, awareness: 4, ...old })
    : session(i + 1, 21, { equanimity: 2, awareness: 2, ...old }, { manual: true });
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  useLanguageStore.setState({ language: 'es', chosen: true, loaded: true });
  useAppStore.setState({
    sessions: SESSIONS,
    deletedSessions: [],
    streak: { current: 40, longest: 40 },
    savedTimers: [],
    meditationsReady: true,
    meditationsStatus: 'downloading',
    meditationsTotalCount: 12,
  });
});

// Everything a person can read or hear: texts, labels and placeholders.
function textsOf(node) {
  if (node == null || typeof node === 'boolean') return [];
  if (typeof node !== 'object') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(textsOf);
  const { accessibilityLabel, placeholder } = node.props;
  const icon = 'name' in node.props; // icons are labelled with their own name in tests
  const own = (node.children ?? []).every((c) => typeof c === 'string')
    ? [(node.children ?? []).join('')]
    : textsOf(node.children);
  return [icon ? null : accessibilityLabel, placeholder, ...own].filter(Boolean);
}

const stringsIn = (node) =>
  typeof node === 'string' ? [node] : node && typeof node === 'object' ? Object.values(node).flatMap(stringsIn) : [];
const SPANISH = new Set(stringsIn(es));
const ONLY_ENGLISH = new Set(stringsIn(en).filter((text) => !SPANISH.has(text)));
const ENGLISH_WORDS = /\b(the|your|you|of|with|and|is|to|in|on|by|sessions?|days?|week|months?|year|today|meditation|save|edit)\b/i;

function expectSpanish(tree) {
  const texts = textsOf(tree);
  expect(texts.length).toBeGreaterThan(0);
  expect(texts.filter((text) => ONLY_ENGLISH.has(text) || ENGLISH_WORDS.test(text))).toEqual([]);
}

it('the check itself notices English', async () => {
  useLanguageStore.setState({ language: 'en' });
  const { toJSON } = render(<StatsScreen navigation={navigation} />);
  expect(() => expectSpanish(toJSON())).toThrow();
});

describe('in Spanish', () => {
  it.each([
    ['Splash', SplashScreen, {}],
    ['Download', DownloadScreen, {}],
    ['Home', HomeScreen, {}],
    ['Statistics', StatsScreen, {}],
    ['All sessions', SessionsScreen, {}],
    ['Complete', CompleteScreen, { duration: 30, streakCount: 1, sessionTimestamp: 1 }],
    ['Session', SessionScreen, { prepSeconds: 60, meditationTime: 10, startBell: 'Aguda', endBell: 'Grave' }],
  ])('%s has no English left', async (_name, Screen, params) => {
    const { toJSON, unmount } = render(<Screen navigation={navigation} route={{ params }} />);
    await act(async () => {});
    expectSpanish(toJSON());
    unmount();
  });

  it.each(['Semana', 'Mes', 'Año'])('Statistics by %s has no English left', (period) => {
    const { toJSON, getByLabelText, getByText } = render(<StatsScreen navigation={navigation} />);
    fireEvent.press(getByLabelText(period));
    // The texts made from the scores are there to be checked, also the folded ones.
    getByText('Tienes más ecuanimidad por la mañana');
    getByText(/tuvieron 4 o 5 en ambas/);
    fireEvent.press(getByText(/^Sin un patrón claro aún/));
    expectSpanish(toJSON());
  });

  it.each(['Nuevo temporizador', 'Personalizado', 'Guiadas', 'Añadir una meditación pasada', 'Idioma'])(
    'the sheet "%s" has no English left',
    async (label) => {
      const { toJSON, getByLabelText, queryByLabelText } = render(<HomeScreen navigation={navigation} />);
      fireEvent.press(getByLabelText(label));
      await act(async () => {});
      const other = queryByLabelText('Otro día');
      if (other) fireEvent.press(other);
      const texts = textsOf(toJSON()).filter((text) => text !== 'English');
      expect(texts.filter((text) => ONLY_ENGLISH.has(text) || ENGLISH_WORDS.test(text))).toEqual([]);
    }
  );

  it('Stop and discard have no English left', async () => {
    const params = { prepSeconds: 60, meditationTime: 10, startBell: 'Aguda', endBell: 'Grave' };
    const { toJSON, getByLabelText, unmount } = render(<SessionScreen navigation={navigation} route={{ params }} />);
    await act(async () => fireEvent.press(getByLabelText('Parar')));
    expectSpanish(toJSON());
    await act(async () => fireEvent.press(getByLabelText('Descartar sesión')));
    expectSpanish(toJSON());
    unmount();
  });
});

describe('the globe on Home', () => {
  it('changes the language at once, saves it, and closes with Done', async () => {
    useLanguageStore.setState({ language: 'en' });
    const { getByLabelText, getByText, queryByText } = render(<HomeScreen navigation={navigation} />);
    fireEvent.press(getByLabelText('Language'));
    expect(getByLabelText('English').props.accessibilityState).toEqual({ selected: true });

    await act(async () => fireEvent.press(getByLabelText('Español')));
    getByText('Tus temporizadores');
    getByText('Las instrucciones guiadas siguen en inglés.');
    expect(await AsyncStorage.getItem('language')).toBe('es');
    expect(useAppStore.getState().sessions).toBe(SESSIONS);

    fireEvent.press(getByLabelText('Listo'));
    expect(queryByText('Español')).toBeNull();
  });
});

describe('the first-open question', () => {
  beforeEach(() => useLanguageStore.setState({ language: 'es', chosen: false }));

  it('starts on the phone’s language, and Continue alone is enough', async () => {
    const { getByLabelText, getByText } = render(<LanguageScreen navigation={navigation} />);
    expect(getByLabelText('Español').props.accessibilityState).toEqual({ selected: true });
    getByText('Elige tu idioma');
    getByText('Choose your language');
    await act(async () => fireEvent.press(getByLabelText('Continuar')));
    expect(await AsyncStorage.getItem('language')).toBe('es');
    expect(useLanguageStore.getState().chosen).toBe(true);
    expect(navigation.replace.mock.calls).toEqual([['Home']]);
  });

  it('goes to the download when the audio is missing', async () => {
    useAppStore.setState({ meditationsReady: false });
    const { getByLabelText } = render(<LanguageScreen navigation={navigation} />);
    await act(async () => fireEvent.press(getByLabelText('English')));
    await act(async () => fireEvent.press(getByLabelText('Continue')));
    expect(await AsyncStorage.getItem('language')).toBe('en');
    expect(navigation.replace.mock.calls).toEqual([['Download']]);
  });
});
