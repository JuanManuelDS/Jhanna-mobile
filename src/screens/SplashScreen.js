import { useEffect, useRef, useState } from 'react';
import { View, Text, AccessibilityInfo } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Rect } from 'react-native-svg';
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
import useAppStore from '../store/useAppStore';

const MIN_SPLASH_MS = 3000;

function RadiantLogo({ size = 180 }) {
  const cx = size / 2;
  const cy = size / 2;
  const color = '#A0654A';
  const rayCount = 36;
  const innerR = size * 0.26;
  const outerR = size * 0.47;
  const barW = size * 0.34;
  const barH = size * 0.078;
  const barGap = size * 0.055;
  const barR = barH / 2;

  const rays = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(angle) * innerR;
    const y1 = cy + Math.sin(angle) * innerR;
    const x2 = cx + Math.cos(angle) * outerR;
    const y2 = cy + Math.sin(angle) * outerR;
    const sw = i % 3 === 0 ? 2.8 : i % 2 === 0 ? 2 : 1.3;
    rays.push(
      <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={color} strokeWidth={sw} strokeLinecap="round" />
    );
  }

  return (
    <Svg testID="splash-radiant-logo" viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {rays}
      <Rect x={cx - barW / 2} y={cy - barGap - barH}
        width={barW} height={barH} rx={barR} fill={color} />
      <Rect x={cx - barW / 2} y={cy + barGap}
        width={barW} height={barH} rx={barR} fill={color} />
    </Svg>
  );
}

export default function SplashScreen({ navigation }) {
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

  // Kick off the file-presence check on mount. No flow other than Splash may
  // navigate directly to Home — this keeps the duration prefetch on Home safe.
  useEffect(() => {
    checkMeditationFiles();
  }, []);

  // Exit when all four gates pass. Destination depends on whether meditation
  // audio files are already on-device (happy path: Home) or need downloading.
  useEffect(() => {
    if (!timerElapsed || !fontsLoaded || !hydrated || !meditationsCheckDone) return;
    if (exitStarted.current) return;
    exitStarted.current = true;

    const target = meditationsReady ? 'Home' : 'Download';
    const navigate = () => navigation.replace(target);

    if (reduceMotion) {
      opacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.cubic) },
        (finished) => { if (finished) runOnJS(navigate)(); });
    } else {
      logoScale.value = withTiming(1.04, { duration: 500, easing: Easing.in(Easing.cubic) });
      opacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.cubic) },
        (finished) => { if (finished) runOnJS(navigate)(); });
    }
  }, [timerElapsed, fontsLoaded, hydrated, meditationsCheckDone, meditationsReady, reduceMotion]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5E6D3' }} edges={['top', 'bottom']}>
      <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, contentStyle]}>
        <Animated.View style={logoStyle}>
          <RadiantLogo size={180} />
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
          }}>Meditation Timer</Text>
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
}
