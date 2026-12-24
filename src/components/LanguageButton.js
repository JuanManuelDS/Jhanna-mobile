import { Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStrings } from '../i18n';

export default function LanguageButton({ onPress }) {
  const t = useStrings();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={t.language.title}
      className="h-[38px] w-11 items-center justify-center rounded-xl bg-brown/10"
    >
      <MaterialCommunityIcons name="web" size={20} color="#A0654A" />
    </Pressable>
  );
}
