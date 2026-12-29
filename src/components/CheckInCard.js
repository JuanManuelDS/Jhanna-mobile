import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import PlanSheet from './PlanSheet';
import useAppStore from '../store/useAppStore';
import { getCheckIn } from '../utils/checkIns';
import { formatDay } from '../utils/insights';
import { useStrings } from '../i18n';

function Row({ icon, title, detail, action, highlighted, onPress }) {
  const color = highlighted ? 'text-offwhite' : 'text-ink';
  const iconColor = highlighted ? '#FFF8F0' : '#A0654A';
  const content = (
    <>
      <MaterialCommunityIcons name={icon} size={20} color={iconColor} />
      <View className="flex-1">
        <Text className={`font-sans-semibold text-[15px] ${color}`}>{title}</Text>
        <Text className={`font-sans text-[13px] leading-[18px] ${color}`}>{detail}</Text>
      </View>
      {action ? <MaterialCommunityIcons name={action} size={18} color={iconColor} /> : null}
    </>
  );
  const className = `flex-row items-center gap-3 rounded-2xl px-3.5 py-3 ${highlighted ? 'bg-brown' : ''}`;
  if (!onPress) return <View className={className}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      className={className}
    >
      {content}
    </Pressable>
  );
}

// The two-week check-in and the sitting plan it compares with.
export default function CheckInCard({ today, onOpen }) {
  const t = useStrings();
  const sessions = useAppStore((s) => s.sessions);
  const checkIns = useAppStore((s) => s.checkIns);
  const plan = useAppStore((s) => s.plan);
  const [editing, setEditing] = useState(false);
  const period = useMemo(() => getCheckIn(checkIns, sessions, today), [checkIns, sessions, today]);

  let detail = t.checkIn.notYet;
  if (period) detail = period.due ? t.checkIn.ready : t.checkIn.next(formatDay(period.dueOn));

  return (
    <View
      testID="check-in-card"
      className="mb-3.5 gap-0.5 rounded-[20px] border border-sand/30 bg-offwhite/80 p-1.5"
    >
      <Row
        icon="notebook-outline"
        title={t.checkIn.title}
        detail={detail}
        action={period ? 'chevron-right' : null}
        highlighted={!!period?.due}
        onPress={period ? onOpen : null}
      />
      <Row
        icon="target"
        title={t.plan.title}
        detail={t.plan.summary(plan.morning, plan.evening, plan.group)}
        action="pencil-outline"
        onPress={() => setEditing(true)}
      />
      {editing ? <PlanSheet onClose={() => setEditing(false)} /> : null}
    </View>
  );
}
