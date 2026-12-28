import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useEffect } from 'react';
import { useStrings } from '../i18n';

function BellIcon({ ringing }) {
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);

  useEffect(() => {
    if (!ringing) return;
    scale.value = withSequence(
      withTiming(1.45, { duration: 105 }),
      withTiming(1.45, { duration: 105 }),
      withTiming(1.3, { duration: 105 }),
      withTiming(1, { duration: 105 })
    );
    rotate.value = withSequence(
      withTiming(-15, { duration: 105 }),
      withTiming(15, { duration: 105 }),
      withTiming(-10, { duration: 105 }),
      withTiming(0, { duration: 105 })
    );
  }, [ringing]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View style={animStyle}>
      <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2a7 7 0 0 0-7 7v3.17L3.29 14H20.7L19 12.17V9a7 7 0 0 0-7-7Z"
          fill="#E8936A"
          opacity="0.9"
        />
        <Path
          d="M10 17a2 2 0 0 0 4 0"
          stroke="#E8936A"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.9"
        />
      </Svg>
    </Animated.View>
  );
}

export default function PhaseLabel({ phase, ringing, phaseKey }) {
  const t = useStrings();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-6);

  useEffect(() => {
    opacity.value = 0;
    translateY.value = -6;
    opacity.value = withTiming(1, { duration: 500 });
    translateY.value = withTiming(0, { duration: 500 });
  }, [phaseKey]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const label = phase === 'preparation' ? t.session.preparation : t.session.meditation;

  return (
    <Animated.View style={[styles.container, fadeStyle]}>
      <BellIcon ringing={ringing} />
      <Text style={styles.text}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,248,240,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(200,169,110,0.25)',
    borderRadius: 20,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 18,
  },
  text: {
    color: '#A0654A',
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    fontFamily: 'DMSans_500Medium',
  },
});
