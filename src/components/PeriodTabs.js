import { View, Text, Pressable } from 'react-native';
import { useStrings } from '../i18n';

const PERIODS = ['week', 'month', 'year'];

export default function PeriodTabs({ value, onChange }) {
  const t = useStrings();
  return (
    <View className="flex-row rounded-[14px] bg-brown/10 p-1">
      {PERIODS.map((period) => {
        const active = period === value;
        return (
          <Pressable
            key={period}
            onPress={() => onChange(period)}
            accessibilityRole="tab"
            accessibilityLabel={t.stats.periods[period]}
            accessibilityState={{ selected: active }}
            className={`h-11 flex-1 items-center justify-center rounded-[11px] ${
              active ? 'bg-offwhite' : ''
            }`}
          >
            <Text className="font-sans-medium text-sm text-ink">{t.stats.periods[period]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
