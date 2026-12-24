import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { formatMSS } from '../utils/timer';
import { useStrings } from '../i18n';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const R = 112;
const CX = 132;
const CY = 132;
const SIZE = 264;
const CIRCUMFERENCE = 2 * Math.PI * R;
// Rotate arc to start at 12 o'clock
const START_OFFSET = CIRCUMFERENCE * 0.25;

const GLOW_SIZE = SIZE + 52;

export default function CircularTimer({ phaseDurationSec, remainingSec, overtimeSec = 0, isPaused, phaseKey }) {
  const t = useStrings();
  const progress = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(progress);
    const target = remainingSec / phaseDurationSec;
    progress.value = target;
  }, [phaseKey]);

  useEffect(() => {
    cancelAnimation(progress);
    if (isPaused) return;
    const target = 0;
    const durationMs = remainingSec * 1000;
    progress.value = withTiming(target, {
      duration: durationMs,
      easing: Easing.linear,
    });
  }, [isPaused, phaseKey]);

  const animatedProps = useAnimatedProps(() => {
    const dash = CIRCUMFERENCE * progress.value;
    const gap = CIRCUMFERENCE - dash;
    return {
      strokeDasharray: [dash, gap],
    };
  });

  const timeLabel = overtimeSec > 0 ? formatMSS(overtimeSec) : formatMSS(remainingSec);

  return (
    <View style={styles.wrapper}>
      {/* Static ambient glow behind the timer */}
      <Svg width={GLOW_SIZE} height={GLOW_SIZE} style={styles.glow}>
        <Defs>
          <RadialGradient id="glowGrad" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#E8936A" stopOpacity="0.18" />
            <Stop offset="50%" stopColor="#D4B856" stopOpacity="0.08" />
            <Stop offset="72%" stopColor="#D4B856" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#glowGrad)" />
      </Svg>

      <Svg width={SIZE} height={SIZE}>
        <Defs>
          <LinearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#E8936A" />
            <Stop offset="100%" stopColor="#D4B856" />
          </LinearGradient>
        </Defs>
        {/* Filled inner disc */}
        <Circle
          cx={CX}
          cy={CY}
          r={R}
          fill="rgba(255,248,240,0.55)"
          stroke="rgba(200,169,110,0.22)"
          strokeWidth="1"
        />
        {/* Track */}
        <Circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="rgba(200,169,110,0.25)"
          strokeWidth="5"
        />
        {/* Progress arc */}
        <AnimatedCircle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="url(#arcGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDashoffset={-START_OFFSET}
          animatedProps={animatedProps}
        />
      </Svg>

      {/* Centered text overlay */}
      <View style={styles.textOverlay}>
        <Text style={styles.timeText}>{timeLabel}</Text>
        <Text style={styles.remainingText}>{t.session.remaining}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: SIZE,
    height: SIZE,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    top: -26,
    left: -26,
  },
  textOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    color: '#A0654A',
    fontSize: 52,
    letterSpacing: 1,
    fontFamily: 'DMSerifDisplay_400Regular',
  },
  remainingText: {
    color: '#C8A96E',
    fontSize: 10,
    letterSpacing: 3.5,
    marginTop: 8,
    fontFamily: 'DMSans_500Medium',
  },
});
