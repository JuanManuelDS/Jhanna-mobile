import { useMemo, useState } from 'react';
import { View, Text, SectionList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenHeader from '../components/ScreenHeader';
import SessionRow from '../components/SessionRow';
import ManualSessionSheet from '../components/ManualSessionSheet';
import useAppStore from '../store/useAppStore';
import { groupByMonth } from '../utils/insights';
import { useStrings } from '../i18n';

export default function SessionsScreen({ navigation }) {
  const t = useStrings();
  const sessions = useAppStore((s) => s.sessions);
  const [editing, setEditing] = useState(null);
  const sections = useMemo(() => groupByMonth(sessions), [sessions, t]);

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['bottom']}>
      <SectionList
        sections={sections}
        initialNumToRender={20}
        keyExtractor={(s) => String(s.timestamp)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <ScreenHeader title={t.stats.allSessions} onBack={() => navigation.goBack()} />
        }
        renderSectionHeader={({ section }) => (
          <View className="flex-row items-baseline justify-between pb-1 pt-4">
            <Text accessibilityRole="header" className="font-serif text-xl text-brown">
              {section.title}
            </Text>
            <Text className="font-sans-medium text-sm text-ink">{t.format.mins(section.mins)}</Text>
          </View>
        )}
        renderItem={({ item, index }) => (
          <SessionRow session={item} isFirst={index === 0} onEdit={setEditing} />
        )}
      />
      {editing ? <ManualSessionSheet session={editing} onClose={() => setEditing(null)} /> : null}
    </SafeAreaView>
  );
}
