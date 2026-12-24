import { useMemo, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenHeader from '../components/ScreenHeader';
import PeriodTabs from '../components/PeriodTabs';
import StatsCard from '../components/StatsCard';
import ReviewChart from '../components/ReviewChart';
import StatTiles from '../components/StatTiles';
import InsightsCard from '../components/InsightsCard';
import RecentSessionsCard from '../components/RecentSessionsCard';
import useAppStore from '../store/useAppStore';
import { formatMins, getReview } from '../utils/insights';
import { todayLocalISO } from '../utils/date';

function StreakChip({ days }) {
  const text = `${days} ${days === 1 ? 'day' : 'days'}`;
  return (
    <View
      accessible
      accessibilityLabel={`Current streak: ${text}`}
      className="flex-row items-center gap-1.5 rounded-[22px] border border-sand/50 bg-sand/20 py-2 pl-2.5 pr-3.5"
    >
      <MaterialCommunityIcons name="fire" size={22} color="#E8936A" />
      <Text className="font-sans-semibold text-[17px] leading-[22px] text-ink">{text}</Text>
    </View>
  );
}

export default function StatsScreen({ navigation }) {
  const [period, setPeriod] = useState('month');
  const sessions = useAppStore((s) => s.sessions);
  const streak = useAppStore((s) => s.streak);
  const today = todayLocalISO();
  const review = useMemo(() => getReview(period, sessions, today), [period, sessions, today]);

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Your Practice" onBack={() => navigation.goBack()}>
          <StreakChip days={streak.current} />
        </ScreenHeader>

        <PeriodTabs value={period} onChange={setPeriod} />

        <StatsCard className="mt-3.5" testID="summary-card">
          <Text className="font-sans-medium text-sm text-ink">{review.heading}</Text>
          <Text testID="period-total" className="font-serif text-[44px] leading-[54px] text-brown">
            {formatMins(review.total)}
          </Text>
          <Text testID="period-summary" className="font-sans-medium text-[15px] leading-5 text-ink">
            {review.summary}
          </Text>
          {review.note ? (
            <Text testID="period-note" className="mt-1 font-sans text-[13px] leading-[18px] text-ink">
              {review.note}
            </Text>
          ) : null}
          <View className="mt-2">
            <ReviewChart chart={review.chart} />
          </View>
        </StatsCard>

        <StatTiles stats={review.stats} />
        <InsightsCard insights={review.insights} />
        <RecentSessionsCard
          sessions={sessions}
          onSeeAll={() => navigation.navigate('Sessions')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
