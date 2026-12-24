import './global.css';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Audio, InterruptionModeAndroid } from 'expo-av';
import AppNavigator from './src/navigation/AppNavigator';
import useAppStore from './src/store/useAppStore';
import { loadLanguage, useLanguage } from './src/i18n';
import {
  setupChannels,
  registerForegroundEventHandler,
} from './src/services/notifeeService';
import { startStreakReminders } from './src/services/streakReminderService';

export default function App() {
  const hydrate = useAppStore((s) => s.hydrate);
  const language = useLanguage();

  useEffect(() => {
    hydrate();
    loadLanguage();

    // Allow audio to play with silent switch on (iOS) and keep playing in background.
    // On Android, DO_NOT_MIX so our bell takes audio focus when it plays.
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      shouldDuckAndroid: false,
    }).catch((e) => console.warn('setAudioModeAsync failed:', e));
  }, []);

  // Set up Notifee channels (idempotent — safe to call on every launch), and rename
  // them when the language changes.
  useEffect(() => {
    setupChannels().catch((e) => console.warn('setupChannels failed:', e));
  }, [language]);

  // Cancel the OS bell sound when the app is in the foreground (useBells handles it)
  useEffect(() => {
    const unsubscribe = registerForegroundEventHandler();
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => startStreakReminders(), []);

  return (
    <SafeAreaProvider>
      <AppNavigator />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
