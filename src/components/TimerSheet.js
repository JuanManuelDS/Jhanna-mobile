import { useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import BottomSheet from './BottomSheet';
import EditableTimePickerCard from './EditableTimePickerCard';
import BellSelect from './BellSelect';
import {
  PREP_MIN,
  PREP_MAX,
  PREP_STEP,
  MED_MIN,
  MED_MAX,
  MED_STEP,
  TIMER_NAME_MAX,
} from '../utils/savedTimers';

const TITLES = { custom: 'Custom timer', new: 'New timer', edit: 'Edit timer' };

function SheetButton({ label, onPress, primary = false, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={`h-12 flex-1 items-center justify-center rounded-2xl border-[1.5px] ${
        primary ? 'border-terracotta bg-terracotta' : 'border-brown/30'
      }`}
      style={disabled ? { opacity: 0.5 } : null}
    >
      <Text className={`font-sans-medium text-[15px] ${primary ? 'text-offwhite' : 'text-brown'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

// mode: 'custom' (run once, or keep it), 'new' or 'edit' (named timer).
export default function TimerSheet({ mode: initialMode, initial, onClose, onBegin, onSave, onDelete }) {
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
    Alert.alert(`Delete "${initial.name}"?`, 'Your past sessions are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  };

  const footer =
    mode === 'custom' ? (
      <View className="flex-row gap-2.5">
        <SheetButton label="Save as timer" onPress={() => setMode('new')} />
        <SheetButton label="Begin once" primary onPress={() => onBegin(values)} />
      </View>
    ) : (
      <View className="flex-row gap-2.5">
        {mode === 'edit' ? (
          <SheetButton label="Delete" onPress={confirmDelete} />
        ) : (
          <SheetButton label="Cancel" onPress={onClose} />
        )}
        <SheetButton
          label="Save"
          primary
          disabled={trimmedName.length === 0}
          onPress={() => onSave({ name: trimmedName, ...values })}
        />
      </View>
    );

  return (
    <BottomSheet title={TITLES[mode]} onClose={onClose} footer={footer}>
      {mode !== 'custom' && (
        <TextInput
          value={name}
          onChangeText={setName}
          autoFocus={mode === 'new'}
          maxLength={TIMER_NAME_MAX}
          placeholder="Name, such as Morning"
          placeholderTextColor="rgba(160,101,74,0.55)"
          returnKeyType="done"
          accessibilityLabel="Timer name"
          className="h-12 rounded-2xl border-[1.5px] border-terracotta bg-offwhite px-4 font-sans text-base text-brown"
          style={{ paddingVertical: 0, lineHeight: undefined }}
        />
      )}
      <EditableTimePickerCard
        label="Preparation"
        sublabel="Settle into stillness"
        value={values.prepSeconds}
        min={PREP_MIN}
        max={PREP_MAX}
        step={PREP_STEP}
        unit="sec"
        formatDisplay={String}
        onChange={setValue('prepSeconds')}
        commitWhileTyping
        testID="prep-picker"
      />
      <EditableTimePickerCard
        label="Meditation"
        sublabel="Jhanna practice"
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
        <BellSelect label="Beginning bell" value={values.startBell} onChange={setValue('startBell')} />
        <BellSelect label="Finishing bell" value={values.endBell} onChange={setValue('endBell')} />
      </View>
    </BottomSheet>
  );
}
