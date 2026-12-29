import { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import KeyboardScreen from '../components/KeyboardScreen';
import ScreenHeader from '../components/ScreenHeader';
import SheetButton from '../components/SheetButton';
import StatsCard from '../components/StatsCard';
import { useAutoSave } from '../hooks/useAutoSave';
import useAppStore from '../store/useAppStore';
import { REFLECTION_IDS, STEPS, getCheckIn, openCheckIn, planAfter } from '../utils/checkIns';
import { checkInText } from '../utils/checkInText';
import { todayLocalISO } from '../utils/date';
import { formatDay } from '../utils/insights';
import { NOTE_MAX, isLogged } from '../utils/sitLog';
import { offerTimerUpdate } from '../utils/timerOffer';
import { useStrings } from '../i18n';

function Hint({ children }) {
  return <Text className="mt-1 font-sans text-[13px] leading-[18px] text-ink">{children}</Text>;
}

// Three steps: reflect, copy the text for the AI, and choose the next evening sit, which
// closes it. It can be left and continued later.
export default function CheckInScreen({ navigation }) {
  const t = useStrings();
  const sessions = useAppStore((s) => s.sessions);
  const checkIns = useAppStore((s) => s.checkIns);
  const plan = useAppStore((s) => s.plan);
  const updateCheckIn = useAppStore((s) => s.updateCheckIn);
  const finishCheckIn = useAppStore((s) => s.finishCheckIn);

  const open = openCheckIn(checkIns);
  const [reflection, setReflection] = useState(open?.reflection ?? {});
  const [message, setMessage] = useState(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const today = todayLocalISO();
  const period = useMemo(() => getCheckIn(checkIns, sessions, today), [checkIns, sessions, today]);

  const track = async (saving) => {
    const { saved } = await saving;
    setSaveFailed(!saved);
    return saved;
  };
  const [saveReflection, flushReflection] = useAutoSave((next) =>
    track(updateCheckIn({ reflection: next }))
  );

  const write = (id, text) => {
    const next = { ...reflection, [id]: text };
    setReflection(next);
    saveReflection(next);
  };

  const copy = async () => {
    flushReflection();
    try {
      await Clipboard.setStringAsync(
        checkInText({ period, plan, reflection, checkIns, sessions, todayISO: today })
      );
    } catch (e) {
      console.warn('could not copy the check-in:', e);
      setMessage(t.checkIn.copyFailed);
      return;
    }
    setMessage(t.checkIn.copied);
    const { morning, evening, group } = plan;
    track(updateCheckIn({ reflection, copiedAt: Date.now(), plan: { morning, evening, group } }));
  };

  const choose = async (step) => {
    flushReflection(); // before it closes, or it would start a new one
    const { evening } = plan;
    await track(finishCheckIn(step));
    navigation.goBack();
    offerTimerUpdate(evening, planAfter(plan, step).evening);
  };

  if (!period) return null;
  const copied = open?.copiedAt != null;
  const steps = plan.evening ? STEPS : ['stay'];

  return (
    <KeyboardScreen edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title={t.checkIn.title} onBack={() => navigation.goBack()} />
        <Text className="font-sans-medium text-[15px] text-ink">
          {t.checkIn.period(formatDay(period.from), formatDay(today))}
        </Text>
        <Text testID="check-in-sits" className="font-sans text-[13px] text-ink">
          {t.checkIn.sits(period.sessions.length, period.sessions.filter(isLogged).length)}
        </Text>

        <StatsCard title={t.checkIn.reflect} className="mt-4">
          <Hint>{t.checkIn.reflectHint}</Hint>
          {REFLECTION_IDS.map((id) => (
            <View key={id} className="mt-4 gap-2">
              <Text className="font-sans-medium text-sm leading-[19px] text-ink">
                {t.checkIn.questions[id]}
              </Text>
              <TextInput
                value={reflection[id] ?? ''}
                onChangeText={(text) => write(id, text)}
                onBlur={flushReflection}
                multiline
                maxLength={NOTE_MAX}
                accessibilityLabel={t.checkIn.questions[id]}
                className="min-h-[64px] rounded-2xl border border-brown/40 bg-cream/50 px-3.5 py-2.5 font-sans text-[15px] text-ink"
                style={{ textAlignVertical: 'top' }}
              />
            </View>
          ))}
        </StatsCard>

        <StatsCard title={t.checkIn.copy} className="mt-3.5">
          <Hint>{t.checkIn.copyHint}</Hint>
          <View className="mt-3.5 flex-row">
            <SheetButton label={t.checkIn.copyButton} primary={!copied} onPress={copy} />
          </View>
          {message ? (
            <Text accessibilityLiveRegion="polite" className="mt-2.5 font-sans-medium text-sm text-ink">
              {message}
            </Text>
          ) : null}
        </StatsCard>

        <StatsCard title={t.checkIn.step} className="mt-3.5">
          <Hint>{copied ? t.checkIn.stepHint : t.checkIn.stepLocked}</Hint>
          {steps.map((step) => {
            const minutes = planAfter(plan, step).evening;
            return (
              <View key={step} className="mt-2.5 flex-row">
                <SheetButton
                  label={plan.evening ? t.checkIn.steps[step](minutes) : t.checkIn.finish}
                  disabled={!copied || (step !== 'stay' && minutes === plan.evening)}
                  onPress={() => choose(step)}
                />
              </View>
            );
          })}
        </StatsCard>

        {saveFailed ? (
          <Pressable
            onPress={() => track(updateCheckIn({ reflection }))}
            accessibilityRole="button"
            className="mt-2 py-2"
          >
            <Text className="text-center font-sans text-[13px] text-ink">{t.log.notSaved}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardScreen>
  );
}
