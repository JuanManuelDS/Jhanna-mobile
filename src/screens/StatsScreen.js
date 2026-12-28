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
import ManualSessionSheet from '../components/ManualSessionSheet';
import ScoresSection from '../components/ScoresSection';
import useAppStore from '../store/useAppStore';
import { getReview } from '../utils/insights';
import { getPatterns } from '../utils/patterns';
import { todayLocalISO } from '../utils/date';
import { useStrings } from '../i18n';

function StreakChip({ days }) {
  const t = useStrings();
  const text = t.format.days(days);
  return (
    <View
      accessible
      accessibilityLabel={t.stats.currentStreak(text)}
      className="flex-row items-center gap-1.5 rounded-[20px] border border-sand/50 bg-sand/20 py-1.5 pl-2 pr-3"
    >
      <MaterialCommunityIcons name="fire" size={18} color="#E8936A" />
      <Text className="font-sans-semibold text-sm text-ink">{text}</Text>
    </View>
  );
}

export default function StatsScreen({ navigation }) {
  const t = useStrings();
  const [period, setPeriod] = useState('month');
  const [editing, setEditing] = useState(null);
  const sessions = useAppStore((s) => s.sessions);
  const streak = useAppStore((s) => s.streak);
  const today = todayLocalISO();
  // `t` is there because both come with their texts written.
  const review = useMemo(() => getReview(period, sessions, today), [period, sessions, today, t]);
  const patterns = useMemo(() => getPatterns(sessions, today), [sessions, today, t]);

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title={t.stats.title} onBack={() => navigation.goBack()}>
          <StreakChip days={streak.current} />
        </ScreenHeader>

        <PeriodTabs value={period} onChange={setPeriod} />

        <StatsCard className="mt-3.5" testID="summary-card">
          <Text className="font-sans-medium text-sm text-ink">{review.heading}</Text>
          <Text testID="period-total" className="font-serif text-[44px] leading-[54px] text-brown">
            {t.format.mins(review.total)}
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
        <InsightsCard insights={review.insights} patterns={patterns} />
        <RecentSessionsCard
          sessions={sessions}
          onSeeAll={() => navigation.navigate('Sessions')}
          onEdit={setEditing}
        />
        <ScoresSection sessions={sessions} today={today} />
      </ScrollView>
      {editing ? <ManualSessionSheet session={editing} onClose={() => setEditing(null)} /> : null}
    </SafeAreaView>
  );
}
