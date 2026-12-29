import { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import KeyboardScreen from '../components/KeyboardScreen';
import ManualSessionSheet from '../components/ManualSessionSheet';
import ScreenHeader from '../components/ScreenHeader';
import SheetButton from '../components/SheetButton';
import SitLog from '../components/SitLog';
import useAppStore from '../store/useAppStore';
import { sessionStart } from '../utils/insights';
import { useStrings } from '../i18n';

// One past sit: its log can be filled in or corrected at any time. The time and length
// can only change if it was added by hand.
export default function SitScreen({ route, navigation }) {
  const t = useStrings();
  // Changing the time of a sit replaces it with a new one, with its own timestamp.
  const [timestamp, setTimestamp] = useState(route.params.timestamp);
  const [editing, setEditing] = useState(null);
  const session = useAppStore((s) => s.sessions.find((x) => x.timestamp === timestamp));

  const handleChanged = (changed) => {
    if (changed.timestamp) setTimestamp(changed.timestamp);
    else navigation.goBack(); // deleted
  };

  let details = null;
  if (session) {
    const start = sessionStart(session);
    details = [t.format.longDay(start), t.format.time(start), `${session.duration} min`];
    if (session.group) details.push(t.sit.group);
    else if (session.manual) details.push(t.sit.byHand);
  }

  return (
    <KeyboardScreen edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title={t.log.title} onBack={() => navigation.goBack()} />
        <Text testID="sit-details" className="font-sans-medium text-[15px] text-ink">
          {details?.join(', ')}
        </Text>
        <Text className="mb-6 mt-1 font-sans text-[13px] text-ink">{t.log.optional}</Text>
        <SitLog key={timestamp} timestamp={timestamp} />
        {session?.manual ? (
          <View className="mt-7 flex-row">
            <SheetButton label={t.sit.edit} onPress={() => setEditing(session)} />
          </View>
        ) : null}
      </ScrollView>
      {editing ? (
        <ManualSessionSheet
          session={editing}
          onClose={() => setEditing(null)}
          onChanged={handleChanged}
        />
      ) : null}
    </KeyboardScreen>
  );
}
