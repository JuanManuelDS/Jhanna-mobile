import { useState } from 'react';
import { View, TextInput, Alert } from 'react-native';
import BottomSheet from './BottomSheet';
import EditableTimePickerCard from './EditableTimePickerCard';
import BellSelect from './BellSelect';
import SheetButton from './SheetButton';
import {
  PREP_MIN,
  PREP_MAX,
  PREP_STEP,
  MED_MIN,
  MED_MAX,
  MED_STEP,
  TIMER_NAME_MAX,
} from '../utils/savedTimers';
import { useStrings } from '../i18n';

// mode: 'custom' (run once, or keep it), 'new' or 'edit' (named timer).
export default function TimerSheet({ mode: initialMode, initial, onClose, onBegin, onSave, onDelete }) {
  const t = useStrings();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState(initial.name ?? '');
  const [values, setValues] = useState({
    prepSeconds: initial.prepSeconds,
    meditationTime: initial.meditationTime,
    startBell: initial.startBell,
    endBell: initial.endBell,
  });

  const setValue = (key) => (next) => setValues((prev) => ({ ...prev, [key]: next }));
  const trimmedName = name.trim();

  const confirmDelete = () => {
    Alert.alert(t.timer.deleteTitle(initial.name), t.timer.deleteText, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.common.delete, style: 'destructive', onPress: onDelete },
    ]);
  };

  const footer =
    mode === 'custom' ? (
      <View className="flex-row gap-2.5">
        <SheetButton label={t.timer.saveAs} onPress={() => setMode('new')} />
        <SheetButton label={t.timer.beginOnce} primary onPress={() => onBegin(values)} />
      </View>
    ) : (
      <View className="flex-row gap-2.5">
        {mode === 'edit' ? (
          <SheetButton label={t.common.delete} onPress={confirmDelete} />
        ) : (
          <SheetButton label={t.common.cancel} onPress={onClose} />
        )}
        <SheetButton
          label={t.common.save}
          primary
          disabled={trimmedName.length === 0}
          onPress={() => onSave({ name: trimmedName, ...values })}
        />
      </View>
    );

  return (
    <BottomSheet title={t.timer.titles[mode]} onClose={onClose} footer={footer}>
      {mode !== 'custom' && (
        <TextInput
          value={name}
          onChangeText={setName}
          autoFocus={mode === 'new'}
          maxLength={TIMER_NAME_MAX}
          placeholder={t.timer.namePlaceholder}
          placeholderTextColor="rgba(160,101,74,0.55)"
          returnKeyType="done"
          accessibilityLabel={t.timer.name}
          className="h-12 rounded-2xl border-[1.5px] border-terracotta bg-offwhite px-4 font-sans text-base text-brown"
          style={{ paddingVertical: 0, lineHeight: undefined }}
        />
      )}
      <EditableTimePickerCard
        label={t.timer.preparation}
        sublabel={t.timer.preparationHint}
        value={values.prepSeconds}
        min={PREP_MIN}
        max={PREP_MAX}
        step={PREP_STEP}
        unit={t.timer.sec}
        formatDisplay={String}
        onChange={setValue('prepSeconds')}
        commitWhileTyping
        testID="prep-picker"
      />
      <EditableTimePickerCard
        label={t.timer.meditation}
        sublabel={t.timer.meditationHint}
        value={values.meditationTime}
        min={MED_MIN}
        max={MED_MAX}
        step={MED_STEP}
        unit="min"
        formatDisplay={String}
        onChange={setValue('meditationTime')}
        commitWhileTyping
        testID="meditation-picker"
      />
      <View className="flex-row gap-2.5">
        <BellSelect label={t.timer.startBell} value={values.startBell} onChange={setValue('startBell')} />
        <BellSelect label={t.timer.endBell} value={values.endBell} onChange={setValue('endBell')} />
      </View>
    </BottomSheet>
  );
}
