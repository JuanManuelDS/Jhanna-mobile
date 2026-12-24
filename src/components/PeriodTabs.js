import { View, Text, Pressable } from 'react-native';

const PERIODS = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: 'Year', value: 'year' },
];

export default function PeriodTabs({ options = PERIODS, value, onChange }) {
  return (
    <View className="flex-row rounded-[14px] bg-brown/10 p-1">
      {options.map((period) => {
        const active = period.value === value;
        return (
          <Pressable
            key={period.value}
            onPress={() => onChange(period.value)}
            accessibilityRole="tab"
            accessibilityLabel={period.label}
            accessibilityState={{ selected: active }}
            className={`h-11 flex-1 items-center justify-center rounded-[11px] ${
              active ? 'bg-offwhite' : ''
            }`}
          >
            <Text className="font-sans-medium text-sm text-ink">{period.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
