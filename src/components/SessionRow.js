import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDay, sessionStart, sessionStartDay } from '../utils/insights';
import { useStrings } from '../i18n';

// `onOpen` gets the session.
export default function SessionRow({ session, isFirst = false, onOpen }) {
  const t = useStrings();
  const startTime = t.format.time(sessionStart(session));
  const day = formatDay(sessionStartDay(session));
  let detail = startTime;
  if (session.group) detail = t.stats.groupSitting(startTime);
  else if (session.manual) detail = t.stats.addedByHand(startTime);

  return (
    <Pressable
      testID="session-row"
      onPress={() => onOpen(session)}
      accessibilityRole="button"
      accessibilityLabel={t.stats.openSession(day, startTime, session.duration)}
      className={`flex-row items-center py-3 ${isFirst ? '' : 'border-t border-sand/25'}`}
    >
      <View className="flex-1">
        <Text className="font-sans-medium text-sm text-ink">{day}</Text>
        <Text className="font-sans text-[13px] text-ink">{detail}</Text>
      </View>
      <Text className="font-sans-semibold text-sm text-ink">{session.duration} min</Text>
      <View className="ml-2">
        <MaterialCommunityIcons name="chevron-right" size={18} color="#A0654A" />
      </View>
    </Pressable>
  );
}
