import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Rect, Path } from 'react-native-svg';

function PauseGlyph() {
  return (
    <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <Rect x="6" y="4" width="4.5" height="16" rx="2" fill="#FFF8F0" />
      <Rect x="13.5" y="4" width="4.5" height="16" rx="2" fill="#FFF8F0" />
    </Svg>
  );
}

function PlayGlyph() {
  return (
    <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 4.8v14.4c0 .9 1 1.5 1.8 1L20 13.2a1.3 1.3 0 0 0 0-2.3L8.8 3.8c-.8-.5-1.8.1-1.8 1Z"
        fill="#FFF8F0"
      />
    </Svg>
  );
}

function StopGlyph() {
  return (
    <Svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="5" width="14" height="14" rx="3.5" fill="none" stroke="#A0654A" strokeWidth="1.8" />
    </Svg>
  );
}

export default function SessionControls({ isRunning, onPauseResume, onStop, bottomOffset = 100 }) {
  return (
    <View style={[styles.wrapper, { bottom: bottomOffset }]}>
      <View style={styles.row}>
        <View style={styles.col}>
          <Pressable
            onPress={onPauseResume}
            style={({ pressed }) => [styles.mainShadow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={isRunning ? 'Pause' : 'Resume'}
          >
            <View style={styles.mainButton} testID="pause-button-inner">
              {isRunning ? <PauseGlyph /> : <PlayGlyph />}
            </View>
          </Pressable>
          <Text style={styles.mainLabel}>{isRunning ? 'Pause' : 'Resume'}</Text>
        </View>

        <View style={styles.col}>
          <Pressable
            onPress={onStop}
            style={({ pressed }) => [pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Stop"
          >
            <View style={styles.sideButton} testID="stop-button-inner">
              <StopGlyph />
            </View>
          </Pressable>
          <Text style={styles.sideLabel}>End</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 36,
  },
  col: {
    alignItems: 'center',
  },
  mainShadow: {
    borderRadius: 38,
    shadowColor: '#E8936A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 6,
  },
  mainButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E8936A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,248,240,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(200,169,110,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
  mainLabel: {
    marginTop: 8,
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#A0654A',
    fontFamily: 'DMSans_500Medium',
    textAlign: 'center',
  },
  sideLabel: {
    marginTop: 8,
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#C8A96E',
    fontFamily: 'DMSans_500Medium',
    textAlign: 'center',
  },
});
