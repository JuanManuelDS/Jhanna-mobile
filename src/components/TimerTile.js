import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStrings } from '../i18n';

function tileColors(selected) {
  return {
    borderColor: selected ? '#E8936A' : 'rgba(200,169,110,0.3)',
    backgroundColor: selected ? 'rgba(232,147,106,0.16)' : 'rgba(245,230,211,0.6)',
  };
}

// wide: fills the row, for a timer with no neighbor.
export function SavedTimerTile({ timer, selected, wide = false, compact = false, onPress, onEdit }) {
  const t = useStrings();
  return (
    <View style={{ width: wide ? '100%' : '48.5%' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${timer.name}, ${timer.meditationTime} min`}
        className={`justify-between rounded-2xl border-[1.5px] px-3.5 py-2.5 ${
          compact ? 'h-20' : 'h-[92px]'
        }`}
        style={tileColors(selected)}
      >
        <View className="flex-row items-baseline gap-1">
          <Text className="font-serif text-[30px] leading-[34px] text-brown">
            {timer.meditationTime}
          </Text>
          <Text className="font-sans text-xs text-brown">min</Text>
        </View>
        <Text numberOfLines={1} className="font-sans-medium text-sm text-brown">
          {timer.name}
        </Text>
      </Pressable>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={t.home.editTimer(timer.name)}
        className="absolute right-0 top-0 h-11 w-11 items-center justify-center"
      >
        <MaterialCommunityIcons name="pencil-outline" size={16} color="rgba(160,101,74,0.7)" />
      </Pressable>
    </View>
  );
}

export function ActionTile({ icon, title, subtitle, selected = false, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      className="h-[84px] flex-1 justify-between rounded-2xl border-[1.5px] px-3.5 py-2.5"
      style={tileColors(selected)}
    >
      <MaterialCommunityIcons name={icon} size={22} color="#A0654A" />
      <View>
        <Text numberOfLines={1} adjustsFontSizeToFit className="font-sans-medium text-sm text-brown">
          {title}
        </Text>
        <Text numberOfLines={1} className="font-sans text-[11px] text-brown/80">
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}
