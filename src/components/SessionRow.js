import { View, Text } from 'react-native';
import { formatDay, sessionStart, sessionStartDay } from '../utils/insights';

export default function SessionRow({ session, isFirst = false }) {
  const startTime = sessionStart(session).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <View
      testID="session-row"
      className={`flex-row items-center justify-between py-3 ${
        isFirst ? '' : 'border-t border-sand/25'
      }`}
    >
      <View>
        <Text className="font-sans-medium text-sm text-ink">{formatDay(sessionStartDay(session))}</Text>
        <Text className="font-sans text-[13px] text-ink">{startTime}</Text>
      </View>
      <Text className="font-sans-semibold text-sm text-ink">{session.duration} min</Text>
    </View>
  );
}
