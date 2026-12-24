import { useMemo } from 'react';
import { View, Text, SectionList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenHeader from '../components/ScreenHeader';
import SessionRow from '../components/SessionRow';
import useAppStore from '../store/useAppStore';
import { formatMins, groupByMonth } from '../utils/insights';

export default function SessionsScreen({ navigation }) {
  const sessions = useAppStore((s) => s.sessions);
  const sections = useMemo(() => groupByMonth(sessions), [sessions]);

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['top', 'bottom']}>
      <SectionList
        sections={sections}
        initialNumToRender={20}
        keyExtractor={(s) => String(s.timestamp)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <ScreenHeader title="All sessions" onBack={() => navigation.goBack()} />
        }
        renderSectionHeader={({ section }) => (
          <View className="flex-row items-baseline justify-between pb-1 pt-4">
            <Text accessibilityRole="header" className="font-serif text-xl text-brown">
              {section.title}
            </Text>
            <Text className="font-sans-medium text-sm text-ink">{formatMins(section.mins)}</Text>
          </View>
        )}
        renderItem={({ item, index }) => <SessionRow session={item} isFirst={index === 0} />}
      />
    </SafeAreaView>
  );
}
