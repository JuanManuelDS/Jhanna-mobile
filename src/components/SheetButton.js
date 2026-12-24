import { Text, Pressable } from 'react-native';

export default function SheetButton({ label, onPress, primary = false, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={`h-12 flex-1 items-center justify-center rounded-2xl border-[1.5px] ${
        primary ? 'border-terracotta bg-terracotta' : 'border-brown/30'
      }`}
      style={disabled ? { opacity: 0.5 } : null}
    >
      <Text className={`font-sans-medium text-[15px] ${primary ? 'text-offwhite' : 'text-brown'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
