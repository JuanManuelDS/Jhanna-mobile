import { Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function MonthArrow({ icon, label, disabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={`h-11 w-11 items-center justify-center rounded-xl bg-brown/10 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <MaterialCommunityIcons name={icon} size={22} color="#A0654A" />
    </Pressable>
  );
}
