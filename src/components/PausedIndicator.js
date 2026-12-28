import { Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import { useStrings } from '../i18n';

export default function PausedIndicator() {
  const t = useStrings();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000 }),
        withTiming(0.45, { duration: 1000 })
      ),
      -1,
      false
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={animStyle}>
      <Text style={styles.text}>{t.session.paused}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: {
    marginTop: 16,
    color: '#A0654A',
    fontSize: 10,
    letterSpacing: 4,
    textTransform: 'uppercase',
    fontFamily: 'DMSans_400Regular',
  },
});
