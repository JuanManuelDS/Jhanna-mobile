import { Pressable, Text, View, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function BeginButton({ label = 'Begin Session', onPress, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View className="flex-row items-center justify-center gap-2.5 rounded-[22px] bg-terracotta px-5 py-[18px]">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          className="shrink font-sans-medium text-base tracking-[0.3px] text-offwhite"
        >
          {label}
        </Text>
        <MaterialCommunityIcons name="play" size={18} color="#FFF8F0" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    borderRadius: 22,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    elevation: 4,
  },
  disabled: {
    opacity: 0.5,
  },
});
