import { View, Text } from 'react-native';

export default function StatTiles({ stats }) {
  return (
    <View className="mt-3.5 flex-row gap-2.5">
      {stats.map(({ value, label }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${value} ${label}`}
          className="flex-1 rounded-2xl border border-sand/30 bg-offwhite/80 px-3 py-3.5"
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className="font-serif text-[23px] leading-[28px] text-brown"
          >
            {value}
          </Text>
          <Text className="mt-1 font-sans text-xs text-ink">{label}</Text>
        </View>
      ))}
    </View>
  );
}
