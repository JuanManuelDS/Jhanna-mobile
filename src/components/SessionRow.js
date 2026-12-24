import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDay, sessionStart, sessionStartDay } from '../utils/insights';

// Sessions added by hand have a pencil, and pressing them calls `onEdit`.
export default function SessionRow({ session, isFirst = false, onEdit }) {
  const startTime = sessionStart(session).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const day = formatDay(sessionStartDay(session));
  const Row = session.manual ? Pressable : View;
  const press = session.manual && {
    onPress: () => onEdit(session),
    accessibilityRole: 'button',
    accessibilityLabel: `Edit ${day}, ${startTime}, ${session.duration} min`,
  };

  return (
    <Row
      testID="session-row"
      className={`flex-row items-center py-3 ${isFirst ? '' : 'border-t border-sand/25'}`}
      {...press}
    >
      <View className="flex-1">
        <Text className="font-sans-medium text-sm text-ink">{day}</Text>
        <Text className="font-sans text-[13px] text-ink">
          {session.manual ? `${startTime}, added by hand` : startTime}
        </Text>
      </View>
      <Text className="font-sans-semibold text-sm text-ink">{session.duration} min</Text>
      {session.manual ? (
        <View className="ml-2.5">
          <MaterialCommunityIcons name="pencil-outline" size={16} color="#A0654A" />
        </View>
      ) : null}
    </Row>
  );
}
