import { Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStrings } from '../i18n';

// `ready` adds a dot: the check-in is there to do.
export default function StatsButton({ ready = false, onPress }) {
  const t = useStrings();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={ready ? `${t.home.statistics}, ${t.checkIn.dueLabel}` : t.home.statistics}
      className="h-[38px] flex-row items-center justify-center rounded-xl bg-brown/10 pl-2.5 pr-3"
    >
      <Text className="mr-1.5 font-sans-medium text-xs tracking-wide text-brown">
        {t.home.statistics}
      </Text>
      <MaterialCommunityIcons name="chart-bar" size={16} color="#A0654A" />
      {ready ? (
        <View
          testID="check-in-dot"
          className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-cream bg-terracotta"
        />
      ) : null}
    </Pressable>
  );
}
