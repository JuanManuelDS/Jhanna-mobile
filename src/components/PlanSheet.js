import { useState } from 'react';
import { View, Text } from 'react-native';
import BottomSheet from './BottomSheet';
import SheetButton from './SheetButton';
import StepperRow from './StepperRow';
import useAppStore from '../store/useAppStore';
import { PLAN_LIMITS } from '../utils/checkIns';
import { clamp } from '../utils/timeFormat';
import { offerTimerUpdate } from '../utils/timerOffer';
import { useStrings } from '../i18n';

const STEPS = { morning: 5, evening: 1, group: 1 };

export default function PlanSheet({ onClose }) {
  const t = useStrings();
  const plan = useAppStore((s) => s.plan);
  const updatePlan = useAppStore((s) => s.updatePlan);
  const [values, setValues] = useState({
    morning: plan.morning,
    evening: plan.evening,
    group: plan.group,
  });

  const save = () => {
    if (Object.keys(values).some((id) => values[id] !== plan[id])) updatePlan(values);
    onClose();
    offerTimerUpdate(plan.evening, values.evening);
  };

  const footer = (
    <View className="flex-row gap-2.5">
      <SheetButton label={t.common.cancel} onPress={onClose} />
      <SheetButton label={t.common.save} primary onPress={save} />
    </View>
  );

  return (
    <BottomSheet title={t.plan.title} onClose={onClose} footer={footer}>
      {Object.entries(STEPS).map(([id, step]) => {
        const max = PLAN_LIMITS[id];
        const label = t.plan[id];
        const add = (change) =>
          setValues((prev) => ({ ...prev, [id]: clamp(prev[id] + change, 0, max) }));
        return (
          <StepperRow
            key={id}
            label={label}
            less={{ label: t.plan.less(label), disabled: values[id] <= 0, onPress: () => add(-step) }}
            more={{ label: t.plan.more(label), disabled: values[id] >= max, onPress: () => add(step) }}
          >
            <Text testID={`plan-${id}`} className="font-serif text-[28px] leading-[32px] text-brown">
              {values[id]}
            </Text>
            <Text className="font-sans text-xs text-brown">
              {id === 'group' ? t.plan.aWeek : t.plan.minutes}
            </Text>
          </StepperRow>
        );
      })}
      <Text className="px-1 font-sans text-[13px] leading-[18px] text-ink">{t.plan.note}</Text>
    </BottomSheet>
  );
}
