import { useEffect, useRef, useState } from 'react';
import { View, Text, AccessibilityInfo } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay, runOnJS, Easing,
} from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import {
  DMSans_300Light, DMSans_400Regular, DMSans_500Medium,
  DMSans_600SemiBold, DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic,
} from '@expo-google-fonts/dm-serif-display';
import RadiantLogo from '../components/RadiantLogo';
import useAppStore from '../store/useAppStore';
import { useLanguageStore, useStrings } from '../i18n';

const MIN_SPLASH_MS = 3000;

export default function SplashScreen({ navigation }) {
  const t = useStrings();
  const [fontsLoaded] = useFonts({
    DMSans_300Light,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSerifDisplay_400Regular,
    DMSerifDisplay_400Regular_Italic,
  });

  const hydrated = useAppStore((s) => s.hydrated);
  const languageLoaded = useLanguageStore((s) => s.loaded);
  const languageChosen = useLanguageStore((s) => s.chosen);
  const meditationsCheckDone = useAppStore((s) => s.meditationsCheckDone);
  const meditationsReady = useAppStore((s) => s.meditationsReady);
  const checkMeditationFiles = useAppStore((s) => s.checkMeditationFiles);

  const [reduceMotion, setReduceMotion] = useState(false);
  const [timerElapsed, setTimerElapsed] = useState(false);
  const exitStarted = useRef(false);
  const entranceFired = useRef(false);

  const opacity = useSharedValue(0);
  const logoScale = useSharedValue(0.92);
  const textTranslateY = useSharedValue(8);
  const textOpacity = useSharedValue(0);

  const contentStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: logoScale.value }] }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub?.remove?.();
  }, []);

  // Entrance animation — fires once after reduce-motion resolves
  useEffect(() => {
    if (entranceFired.current) return;
    entranceFired.current = true;

    if (reduceMotion) {
      logoScale.value = 1;
      textTranslateY.value = 0;
      opacity.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
      textOpacity.value = withTiming(1, { duration: 600 });
    } else {
      opacity.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
      logoScale.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
      textOpacity.value = withDelay(200, withTiming(1, { duration: 600 }));
      textTranslateY.value = withDelay(200, withTiming(0, { duration: 600 }));
    }
  }, [reduceMotion]);

  // 3 s minimum hold
  useEffect(() => {
    const timer = setTimeout(() => setTimerElapsed(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  // Kick off the file-presence check on mount. Only Splash, and the language question
  // that can follow it, may navigate directly to Home — this keeps the duration
  // prefetch on Home safe.
  useEffect(() => {
    checkMeditationFiles();
  }, []);

  // Exit when all five gates pass. The language is asked first if it never was. Then
  // it depends on whether the meditation audio files are already on-device (happy
  // path: Home) or need downloading.
  useEffect(() => {
    if (!timerElapsed || !fontsLoaded || !hydrated || !languageLoaded || !meditationsCheckDone) return;
    if (exitStarted.current) return;
    exitStarted.current = true;

    let target = meditationsReady ? 'Home' : 'Download';
    if (!languageChosen) target = 'Language';
    const navigate = () => navigation.replace(target);

    if (reduceMotion) {
      opacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.cubic) },
        (finished) => { if (finished) runOnJS(navigate)(); });
    } else {
      logoScale.value = withTiming(1.04, { duration: 500, easing: Easing.in(Easing.cubic) });
      opacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.cubic) },
        (finished) => { if (finished) runOnJS(navigate)(); });
    }
  }, [
    timerElapsed, fontsLoaded, hydrated, languageLoaded, languageChosen,
    meditationsCheckDone, meditationsReady, reduceMotion,
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5E6D3' }} edges={['top', 'bottom']}>
      <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, contentStyle]}>
        <Animated.View style={logoStyle}>
          <RadiantLogo size={180} testID="splash-radiant-logo" />
        </Animated.View>
        <Animated.View style={[{ alignItems: 'center', marginTop: 24 }, textStyle]}>
          <Text style={{
            fontFamily: 'DMSerifDisplay_400Regular',
            fontSize: 36, color: '#A0654A', letterSpacing: 3,
          }}>JHANNA</Text>
          <Text style={{
            fontFamily: 'DMSans_400Regular',
            fontSize: 12, color: '#A0654A', opacity: 0.5,
            letterSpacing: 3, textTransform: 'uppercase', marginTop: 2,
          }}>{t.splash.tagline}</Text>
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
}
