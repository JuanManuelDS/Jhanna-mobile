import { View, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StatsCard from './StatsCard';

export default function InsightsCard({ insights }) {
  return (
    <StatsCard title="What stands out" className="mt-3.5" testID="insights-card">
      {insights.length === 0 && (
        <Text className="mt-2 font-sans text-[13px] leading-[19px] text-ink">
          Patterns in your practice will show up here after a few sessions.
        </Text>
      )}
      {insights.map(({ icon, title, detail }, i) => (
        <View
          key={title}
          className={`flex-row items-center gap-3 pt-3.5 ${
            i > 0 ? 'mt-3.5 border-t border-sand/25' : ''
          }`}
        >
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-terracotta/20">
            <MaterialCommunityIcons name={icon} size={20} color="#A0654A" />
          </View>
          <View className="flex-1">
            <Text className="font-sans-semibold text-[15px] leading-5 text-ink">{title}</Text>
            <Text className="mt-0.5 font-sans text-[13px] leading-[18px] text-ink">{detail}</Text>
          </View>
        </View>
      ))}
    </StatsCard>
  );
}
