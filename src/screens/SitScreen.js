import { useState } from 'react';
import { Keyboard, Text } from 'react-native';
import KeyboardScreen from '../components/KeyboardScreen';
import ManualSessionSheet from '../components/ManualSessionSheet';
import ScreenHeader from '../components/ScreenHeader';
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
    else navigation.goBack(); // the sit no longer exists: it was deleted
  };

  const edit = () => {
    Keyboard.dismiss();
    setEditing(session);
  };

  let details = null;
  if (session) {
    const start = sessionStart(session);
    const kind = session.group ? 'detailsGroup' : session.manual ? 'detailsByHand' : 'details';
    details = t.sit[kind]({
      day: t.format.longDay(start),
      time: t.format.time(start),
      minutes: session.duration,
    });
  }

  return (
    <KeyboardScreen
      edges={['bottom']}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
    >
      <ScreenHeader title={t.log.title} onBack={() => navigation.goBack()} />
      <Text testID="sit-details" className="font-sans-medium text-[15px] text-ink">
        {details}
      </Text>
      <Text className="mb-6 mt-1 font-sans text-[13px] text-ink">{t.log.optional}</Text>
      <SitLog
        key={timestamp}
        timestamp={timestamp}
        onEdit={session?.manual ? edit : null}
      />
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
