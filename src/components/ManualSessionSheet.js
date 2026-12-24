import { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import BottomSheet from './BottomSheet';
import DayPicker from './DayPicker';
import SheetButton from './SheetButton';
import useAppStore from '../store/useAppStore';
import { sessionStart } from '../utils/insights';
import {
  DURATION_MAX,
  DURATION_MIN,
  DURATION_STEP,
  endTime,
  endsInFuture,
  findOverlap,
  startDate,
  stepStart,
  suggestValues,
  valuesOf,
} from '../utils/manualSession';
import { todayLocalISO } from '../utils/date';
import { whenSaved } from '../utils/saveAlert';
import { clamp, parseNumeric } from '../utils/timeFormat';

const formatTime = (date) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function StepButton({ symbol, label, disabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className="h-[34px] w-[34px] items-center justify-center rounded-[10px] border-[1.5px] border-sand/70"
      style={disabled ? { opacity: 0.35 } : null}
    >
      <Text className="font-sans text-base leading-none text-brown">{symbol}</Text>
    </Pressable>
  );
}

function StepperRow({ label, detail, less, more, children }) {
  return (
    <View className="flex-row items-center justify-between rounded-2xl border border-sand/30 bg-offwhite/50 px-4 py-3">
      <View className="shrink">
        <Text className="font-sans-medium text-sm text-ink">{label}</Text>
        {detail ? <Text className="font-sans text-[13px] text-brown">{detail}</Text> : null}
      </View>
      <View className="flex-row items-center gap-3">
        <StepButton symbol="−" {...less} />
        <View className="h-12 w-[84px] items-center justify-center">{children}</View>
        <StepButton symbol="+" {...more} />
      </View>
    </View>
  );
}

function DurationInput({ value, onChange }) {
  const [draft, setDraft] = useState(null);
  const change = (text) => {
    const digits = text.replace(/[^0-9]/g, '');
    setDraft(digits);
    const typed = parseNumeric(digits);
    // Reported while typing, because Add can be pressed with the keyboard still open.
    if (typed > 0) onChange(clamp(typed, DURATION_MIN, DURATION_MAX));
  };
  return (
    <TextInput
      value={draft ?? String(value)}
      onChangeText={change}
      onBlur={() => setDraft(null)}
      selectTextOnFocus
      keyboardType="number-pad"
      maxLength={3}
      returnKeyType="done"
      accessibilityLabel="Length in minutes"
      className="w-full text-center font-serif text-[28px] text-brown"
      style={{ padding: 0, height: 32, lineHeight: undefined, includeFontPadding: false }}
    />
  );
}

// Adds a meditation done without the timer or, given a `session` that was added
// this way, changes or deletes it. `onAdded` gets the params for the complete screen.
export default function ManualSessionSheet({ session, onClose, onAdded }) {
  const sessions = useAppStore((s) => s.sessions);
  const lastAdded = useAppStore((s) => s.sessionDefaults.lastAdded);
  const addSession = useAppStore((s) => s.addSession);
  const editSession = useAppStore((s) => s.editSession);
  const deleteSession = useAppStore((s) => s.deleteSession);
  const retrySaveSessions = useAppStore((s) => s.retrySaveSessions);

  const [initial] = useState(() => (session ? valuesOf(session) : suggestValues(lastAdded)));
  const [values, setValues] = useState(initial);
  const savingRef = useRef(false);

  const setValue = (key) => (next) => setValues((prev) => ({ ...prev, [key]: next }));
  const setStart = setValue('startMinutes');
  const setDuration = setValue('duration');
  const { startMinutes, duration } = values;

  const start = startDate(values);
  const ends = formatTime(new Date(endTime(values)));
  const inFuture = endsInFuture(values);
  const overlap = findOverlap(
    values,
    sessions.filter((s) => s.timestamp !== session?.timestamp)
  );
  const [clock, half] = formatTime(start).split(/\s/);

  let message = null;
  if (inFuture) {
    message = `That ends at ${ends}, which is still to come. Pick an earlier time or day.`;
  } else if (overlap) {
    message =
      `You already have a meditation at that time: ${formatTime(sessionStart(overlap))}, ` +
      `${overlap.duration} min. You can still ${session ? 'save' : 'add'} this one.`;
  }

  const openClock = () =>
    DateTimePickerAndroid.open({
      value: start,
      mode: 'time',
      is24Hour: false,
      onChange: (event, picked) => {
        if (event.type === 'set') setStart(picked.getHours() * 60 + picked.getMinutes());
      },
    });

  // Runs once, however often the button is tapped while saving.
  const saveWith = async (save, onDone) => {
    if (savingRef.current) return;
    savingRef.current = true;
    const result = await save();
    whenSaved(result, retrySaveSessions, (last) => onDone({ ...result, ...last }));
  };

  const handleSave = () => {
    if (endsInFuture(values)) return;
    if (!session) {
      const day = start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      saveWith(
        () => addSession(values),
        ({ streak, timestamp }) =>
          onAdded({
            duration,
            streakCount: streak.current,
            sessionTimestamp: timestamp,
            addedFor: `${day}, ${formatTime(start)}`,
          })
      );
      return;
    }
    const changed = Object.keys(initial).some((key) => initial[key] !== values[key]);
    if (changed) saveWith(() => editSession(session.timestamp, values), onClose);
    else onClose();
  };

  const confirmDelete = () => {
    Alert.alert('Delete this meditation?', 'It will no longer count in your statistics or streak.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => saveWith(() => deleteSession(session.timestamp), onClose),
      },
    ]);
  };

  const footer = (
    <View className="flex-row gap-2.5">
      {session ? (
        <SheetButton label="Delete" onPress={confirmDelete} />
      ) : (
        <SheetButton label="Cancel" onPress={onClose} />
      )}
      <SheetButton label={session ? 'Save' : 'Add'} primary disabled={inFuture} onPress={handleSave} />
    </View>
  );

  return (
    <BottomSheet
      title={session ? 'Edit meditation' : 'Add a meditation'}
      onClose={onClose}
      footer={footer}
    >
      <DayPicker
        value={values.date}
        today={todayLocalISO()}
        sessions={sessions}
        onChange={setValue('date')}
      />
      <StepperRow
        label="Started at"
        detail={inFuture ? null : `Ended at ${ends}`}
        less={{
          label: '15 minutes earlier',
          disabled: startMinutes <= 0,
          onPress: () => setStart(stepStart(startMinutes, -1)),
        }}
        more={{
          label: '15 minutes later',
          disabled: stepStart(startMinutes, 1) <= startMinutes,
          onPress: () => setStart(stepStart(startMinutes, 1)),
        }}
      >
        <Pressable
          onPress={openClock}
          accessibilityRole="button"
          accessibilityLabel={`Start time, ${formatTime(start)}`}
          className="h-full w-full items-center justify-center"
        >
          <Text className="font-serif text-[28px] leading-[32px] text-brown">{clock}</Text>
          <Text className="font-sans text-xs text-brown">{half}</Text>
        </Pressable>
      </StepperRow>
      <StepperRow
        label="Length"
        less={{
          label: `${DURATION_STEP} minutes shorter`,
          disabled: duration <= DURATION_MIN,
          onPress: () => setDuration(clamp(duration - DURATION_STEP, DURATION_MIN, DURATION_MAX)),
        }}
        more={{
          label: `${DURATION_STEP} minutes longer`,
          disabled: duration >= DURATION_MAX,
          onPress: () => setDuration(clamp(duration + DURATION_STEP, DURATION_MIN, DURATION_MAX)),
        }}
      >
        <DurationInput value={duration} onChange={setDuration} />
        <Text className="font-sans text-xs text-brown">min</Text>
      </StepperRow>
      {message ? (
        <Text accessibilityLiveRegion="polite" className="px-1 font-sans text-sm leading-[19px] text-ink">
          {message}
        </Text>
      ) : null}
    </BottomSheet>
  );
}
