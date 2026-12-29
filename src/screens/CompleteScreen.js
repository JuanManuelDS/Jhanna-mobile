import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, BackHandler, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path, Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import RatingRow from '../components/RatingRow';
import useAppStore from '../store/useAppStore';
import { RATING_IDS } from '../utils/ratings';
import { useStrings } from '../i18n';

function LotusIcon({ size = 68, color = '#E8936A' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Path
        d="M32 42 C32 42 22 32 22 22 C22 14 27 10 32 10 C37 10 42 14 42 22 C42 32 32 42 32 42Z"
        fill={color}
        opacity={0.9}
      />
      <Path
        d="M32 42 C32 42 14 36 10 26 C7 18 10 12 15 10 C20 8 26 12 28 20 C30 28 32 42 32 42Z"
        fill={color}
        opacity={0.65}
      />
      <Path
        d="M32 42 C32 42 50 36 54 26 C57 18 54 12 49 10 C44 8 38 12 36 20 C34 28 32 42 32 42Z"
        fill={color}
        opacity={0.65}
      />
      <Path
        d="M32 42 C32 42 10 42 6 34 C3 27 6 20 12 18 C18 16 24 20 26 28 C28 34 32 42 32 42Z"
        fill={color}
        opacity={0.4}
      />
      <Path
        d="M32 42 C32 42 54 42 58 34 C61 27 58 20 52 18 C46 16 40 20 38 28 C36 34 32 42 32 42Z"
        fill={color}
        opacity={0.4}
      />
      <Path
        d="M26 44 Q32 50 38 44"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        opacity={0.7}
      />
      <Circle cx={32} cy={24} r={4} fill="#F5E6D3" opacity={0.7} />
    </Svg>
  );
}

function Stat({ label, value, valueTestID }) {
  return (
    <View className="flex-1 items-center" style={{ gap: 4 }}>
      <Text
        testID={valueTestID}
        className="font-serif text-[26px] leading-[29px] text-[#6B4A35]"
      >
        {value}
      </Text>
      <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.1em] text-brown opacity-65">
        {label}
      </Text>
    </View>
  );
}

function BreathRing({ children }) {
  const pulse1 = useSharedValue(0);
  const pulse2 = useSharedValue(0);

  useEffect(() => {
    pulse1.value = withRepeat(
      withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    pulse2.value = withDelay(
      400,
      withRepeat(
        withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
  }, [pulse1, pulse2]);

  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse1.value * 0.06 }],
    opacity: 1 - pulse1.value * 0.3,
  }));
  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse2.value * 0.06 }],
    opacity: 1 - pulse2.value * 0.3,
  }));

  return (
    <View style={styles.ringOuter}>
      <Animated.View style={[styles.ring1, ring1Style]} />
      <Animated.View style={[styles.ring2, ring2Style]} />
      <View style={styles.ringInner}>{children}</View>
    </View>
  );
}

function PrimaryButton({ label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
    >
      {({ pressed }) => (
        <View
          className="h-[54px] w-full items-center justify-center rounded-2xl"
          style={{ backgroundColor: pressed ? '#d97f58' : '#E8936A' }}
        >
          <Text className="font-sans-semibold text-base tracking-[0.01em] text-offwhite">
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
    >
      {({ pressed }) => (
        <View
          className="h-[54px] w-full items-center justify-center rounded-2xl border-[1.5px] border-brown"
          style={{ backgroundColor: pressed ? 'rgba(160,101,74,0.07)' : 'transparent' }}
        >
          <Text className="font-sans-semibold text-base tracking-[0.01em] text-brown">
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function Ratings({ sessionTimestamp }) {
  const t = useStrings();
  const rateSession = useAppStore((s) => s.rateSession);
  const [ratings, setRatings] = useState({});
  const [saveFailed, setSaveFailed] = useState(false);

  // Called on every tap, so nothing is lost if the app is closed from here.
  const save = async (next) => {
    const { saved } = await rateSession(sessionTimestamp, next);
    setSaveFailed(!saved);
  };

  const rate = (id, value) => {
    const next = { ...ratings };
    if (value == null) delete next[id];
    else next[id] = value;
    setRatings(next);
    save(next);
  };

  return (
    <View className="w-full" style={{ marginTop: 32, gap: 14 }}>
      {RATING_IDS.map((id) => (
        <RatingRow
          key={id}
          {...t.ratings[id]}
          value={ratings[id]}
          onChange={(value) => rate(id, value)}
        />
      ))}
      {saveFailed && (
        <Pressable onPress={() => save(ratings)} accessibilityRole="button" className="py-2">
          <Text className="text-center font-sans text-[13px] text-ink">
            {t.complete.ratingsNotSaved}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function CompleteScreen({ route, navigation }) {
  const t = useStrings();
  // `addedFor` is only there for a session added by hand: when it took place.
  const { duration = 0, streakCount = 1, sessionTimestamp, addedFor } = route?.params ?? {};

  const formattedDuration = `${duration} min`;
  const formattedStreak = t.format.days(streakCount);

  const handleReturnHome = useCallback(() => {
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }, [navigation]);

  const handleViewStats = useCallback(() => {
    navigation.navigate('Stats');
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleReturnHome();
        return true;
      });
      return () => sub.remove();
    }, [handleReturnHome])
  );

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['top', 'bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BreathRing>
          <LotusIcon size={64} color="#E8936A" />
        </BreathRing>

        <Text
          className="text-center font-serif text-[32px] leading-[38px] text-[#6B4A35]"
          style={{ marginTop: 30 }}
        >
          {addedFor ? t.complete.addedTitle : t.complete.title}
        </Text>
        <Text
          className="text-center font-sans text-[15px] leading-[22px] text-brown opacity-85"
          style={{ marginTop: 10 }}
        >
          {addedFor ?? t.complete.text}
        </Text>

        <View className="w-full flex-row items-center" style={{ marginTop: 44 }}>
          <Stat label={t.complete.duration} value={formattedDuration} valueTestID="duration-value" />
          <View style={styles.statDivider} />
          <Stat label={t.complete.streak} value={formattedStreak} valueTestID="streak-value" />
        </View>

        {sessionTimestamp != null && <Ratings sessionTimestamp={sessionTimestamp} />}
      </ScrollView>

      <View className="px-6 pb-5 pt-3" style={{ gap: 12 }}>
        <PrimaryButton label={t.common.done} onPress={handleReturnHome} />
        <SecondaryButton label={t.complete.viewStatistics} onPress={handleViewStats} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 16,
  },
  ringOuter: {
    width: 190,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring1: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(160,101,74,0.25)',
  },
  ring2: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(160,101,74,0.12)',
  },
  ringInner: {
    width: 130,
    height: 130,
    borderRadius: 999,
    backgroundColor: 'rgba(232,147,106,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(160,101,74,0.2)',
  },
  primaryButton: {
    width: '100%',
    borderRadius: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  secondaryButton: {
    width: '100%',
    borderRadius: 16,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
});
