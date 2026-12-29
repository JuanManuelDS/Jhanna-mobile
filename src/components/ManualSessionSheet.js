import { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Switch, Alert, Keyboard, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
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
import { useStrings } from '../i18n';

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
  const t = useStrings();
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
      inputAccessoryViewButtonLabel={t.common.done}
      accessibilityLabel={t.manual.lengthInMinutes}
      className="w-full text-center font-serif text-[28px] text-brown"
      style={{ padding: 0, height: 32, lineHeight: undefined, includeFontPadding: false }}
    />
  );
}

// Adds a meditation done without the timer or, given a `session` that was added
// this way, changes or deletes it. `onAdded` gets the params for the complete screen, and
// `onChanged` { timestamp }, with the new one, or without it if the session was deleted.
export default function ManualSessionSheet({ session, onClose, onAdded, onChanged }) {
  const t = useStrings();
  const sessions = useAppStore((s) => s.sessions);
  const lastAdded = useAppStore((s) => s.sessionDefaults.lastAdded);
  const addSession = useAppStore((s) => s.addSession);
  const editSession = useAppStore((s) => s.editSession);
  const deleteSession = useAppStore((s) => s.deleteSession);
  const retrySaveSessions = useAppStore((s) => s.retrySaveSessions);

  const [initial] = useState(() => (session ? valuesOf(session) : suggestValues(lastAdded)));
  const [values, setValues] = useState(initial);
  const [clockOpen, setClockOpen] = useState(false); // iOS only
  const savingRef = useRef(false);

  const setValue = (key) => (next) => setValues((prev) => ({ ...prev, [key]: next }));
  const setStart = setValue('startMinutes');
  const setDuration = setValue('duration');
  const setGroup = setValue('group');
  const { startMinutes, duration } = values;

  const formatTime = t.format.time;
  const start = startDate(values);
  const ends = formatTime(new Date(endTime(values)));
  const inFuture = endsInFuture(values);
  const overlap = findOverlap(
    values,
    sessions.filter((s) => s.timestamp !== session?.timestamp)
  );
  // "7:30 PM" is shown in two lines. In 24 hours there is no second part.
  const [clock, half] = formatTime(start).split(/\s/);

  let message = null;
  if (inFuture) {
    message = t.manual.inFuture(ends);
  } else if (overlap) {
    message = t.manual.overlap(formatTime(sessionStart(overlap)), overlap.duration, !!session);
  }

  const pickTime = (event, picked) => {
    if (event.type === 'set') setStart(picked.getHours() * 60 + picked.getMinutes());
  };

  // Android has a dialog for this. On iOS the picker opens and closes under the row.
  const openClock = () => {
    if (Platform.OS === 'ios') {
      Keyboard.dismiss();
      setClockOpen((open) => !open);
      return;
    }
    DateTimePickerAndroid.open({
      value: start,
      mode: 'time',
      is24Hour: t.format.is24Hour,
      onChange: pickTime,
    });
  };

  // Runs once, however often the button is tapped while saving.
  const saveWith = async (save, onDone) => {
    if (savingRef.current) return;
    savingRef.current = true;
    const result = await save();
    whenSaved(result, retrySaveSessions, (last) => onDone({ ...result, ...last }));
  };

  const finish = ({ timestamp }) => {
    onClose();
    onChanged?.({ timestamp });
  };

  const handleSave = () => {
    if (endsInFuture(values)) return;
    if (!session) {
      const day = t.format.longDay(start);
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
    if (changed) saveWith(() => editSession(session.timestamp, values), finish);
    else onClose();
  };

  const confirmDelete = () => {
    Alert.alert(t.manual.deleteTitle, t.manual.deleteText, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => saveWith(() => deleteSession(session.timestamp), finish),
      },
    ]);
  };

  const footer = (
    <View className="flex-row gap-2.5">
      {session ? (
        <SheetButton label={t.common.delete} onPress={confirmDelete} />
      ) : (
        <SheetButton label={t.common.cancel} onPress={onClose} />
      )}
      <SheetButton label={session ? t.common.save : t.manual.add} primary disabled={inFuture} onPress={handleSave} />
    </View>
  );

  return (
    <BottomSheet
      title={session ? t.manual.editTitle : t.manual.addTitle}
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
        label={t.manual.startedAt}
        detail={inFuture ? null : t.manual.endedAt(ends)}
        less={{
          label: t.manual.earlier,
          disabled: startMinutes <= 0,
          onPress: () => setStart(stepStart(startMinutes, -1)),
        }}
        more={{
          label: t.manual.later,
          disabled: stepStart(startMinutes, 1) <= startMinutes,
          onPress: () => setStart(stepStart(startMinutes, 1)),
        }}
      >
        <Pressable
          onPress={openClock}
          accessibilityRole="button"
          accessibilityLabel={t.manual.startTime(formatTime(start))}
          className="h-full w-full items-center justify-center"
        >
          <Text className="font-serif text-[28px] leading-[32px] text-brown">{clock}</Text>
          {half ? <Text className="font-sans text-xs text-brown">{half}</Text> : null}
        </Pressable>
      </StepperRow>
      {clockOpen ? (
        <View className="items-center rounded-2xl border border-sand/30 bg-offwhite/50">
          <DateTimePicker
            testID="ios-time-picker"
            value={start}
            mode="time"
            display="spinner"
            locale={t.format.locale}
            themeVariant="light"
            textColor="#A0654A"
            onChange={pickTime}
          />
        </View>
      ) : null}
      <StepperRow
        label={t.manual.length}
        less={{
          label: t.manual.shorter(DURATION_STEP),
          disabled: duration <= DURATION_MIN,
          onPress: () => setDuration(clamp(duration - DURATION_STEP, DURATION_MIN, DURATION_MAX)),
        }}
        more={{
          label: t.manual.longer(DURATION_STEP),
          disabled: duration >= DURATION_MAX,
          onPress: () => setDuration(clamp(duration + DURATION_STEP, DURATION_MIN, DURATION_MAX)),
        }}
      >
        <DurationInput value={duration} onChange={setDuration} />
        <Text className="font-sans text-xs text-brown">min</Text>
      </StepperRow>
      <View className="min-h-[52px] flex-row items-center justify-between rounded-2xl border border-sand/30 bg-offwhite/50 px-4 py-2">
        <Text className="font-sans-medium text-sm text-ink">{t.manual.group}</Text>
        <Switch
          value={values.group === true}
          onValueChange={setGroup}
          accessibilityLabel={t.manual.group}
          trackColor={{ false: 'rgba(160,101,74,0.25)', true: '#E8936A' }}
          thumbColor="#FFF8F0"
        />
      </View>
      {message ? (
        <Text accessibilityLiveRegion="polite" className="px-1 font-sans text-sm leading-[19px] text-ink">
          {message}
        </Text>
      ) : null}
    </BottomSheet>
  );
}
