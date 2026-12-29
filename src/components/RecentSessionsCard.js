import { Text, Pressable } from 'react-native';
import SessionRow from './SessionRow';
import StatsCard from './StatsCard';
import { useStrings } from '../i18n';

const RECENT_COUNT = 3;

export default function RecentSessionsCard({ sessions, onSeeAll, onEdit }) {
  const t = useStrings();
  const recent = [...sessions].sort((a, b) => b.timestamp - a.timestamp).slice(0, RECENT_COUNT);

  return (
    <StatsCard title={t.stats.recent} className="mt-3.5">
      {recent.length === 0 && (
        <Text className="mt-2 font-sans text-[13px] text-ink">{t.stats.noSessions}</Text>
      )}
      {recent.map((s, i) => (
        <SessionRow key={s.timestamp} session={s} isFirst={i === 0} onEdit={onEdit} />
      ))}
      {sessions.length > RECENT_COUNT && (
        <Pressable
          onPress={onSeeAll}
          accessibilityRole="button"
          className="mt-1 h-11 items-center justify-center rounded-[14px] border border-brown/40"
        >
          <Text className="font-sans-medium text-sm text-ink">
            {t.stats.seeAll(sessions.length)}
          </Text>
        </Pressable>
      )}
    </StatsCard>
  );
}
