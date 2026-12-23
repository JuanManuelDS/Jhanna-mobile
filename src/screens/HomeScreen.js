import { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StreakBadge from '../components/StreakBadge';
import StatsButton from '../components/StatsButton';
import BreathingOrb from '../components/BreathingOrb';
import BeginButton from '../components/BeginButton';
import { SavedTimerTile, ActionTile } from '../components/TimerTile';
import TimerSheet from '../components/TimerSheet';
import GuidedSheet from '../components/GuidedSheet';
import { getGreeting } from '../utils/greeting';
import { getPredefinedById } from '../utils/predefinedMeditations';
import useAppStore from '../store/useAppStore';

// Past two timers the tiles scroll; showing half a row hints that there are more.
const SCROLLING_TILES_HEIGHT = 126;

export default function HomeScreen({ navigation }) {
  const greeting = getGreeting(new Date().getHours());
  const streak = useAppStore((s) => s.streak);
  const settings = useAppStore((s) => s.settings);
  const savedTimers = useAppStore((s) => s.savedTimers);
  const sessionDefaults = useAppStore((s) => s.sessionDefaults);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const updateSessionDefaults = useAppStore((s) => s.updateSessionDefaults);
  const addTimer = useAppStore((s) => s.addTimer);
  const updateTimer = useAppStore((s) => s.updateTimer);
  const deleteTimer = useAppStore((s) => s.deleteTimer);

  // null | { type: 'custom' | 'new' | 'guided' } | { type: 'edit', timer }
  const [sheet, setSheet] = useState(null);

  const lastPredefinedId = sessionDefaults.lastPredefinedId;
  const selectedPredefId = getPredefinedById(lastPredefinedId) ? lastPredefinedId : null;

  // Drop a stale persisted lastPredefinedId so it does not stick around in storage.
  useEffect(() => {
    if (lastPredefinedId != null && selectedPredefId == null) {
      updateSessionDefaults({ lastPredefinedId: null });
    }
  }, [lastPredefinedId, selectedPredefId, updateSessionDefaults]);

  // With no saved timer selected, Begin uses the last custom times.
  const selectedTimer = savedTimers.find((t) => t.id === sessionDefaults.lastTimerId) ?? null;
  const active = selectedTimer ?? settings;
  const beginLabel = selectedTimer
    ? `Begin ${selectedTimer.name}, ${selectedTimer.meditationTime} min`
    : `Begin ${settings.meditationTime} min`;

  const closeSheet = () => setSheet(null);

  const begin = (params) => {
    closeSheet();
    navigation.navigate('Session', params);
  };

  const beginTimer = ({ prepSeconds, meditationTime, startBell, endBell }) =>
    begin({ prepSeconds, meditationTime, startBell, endBell });

  const handleBeginCustom = (values) => {
    updateSettings(values);
    beginTimer(values);
  };

  const handleSave = (values) => {
    if (sheet.type === 'edit') {
      updateTimer(sheet.timer.id, values);
    } else {
      addTimer(values);
    }
    closeSheet();
  };

  const handleDelete = () => {
    deleteTimer(sheet.timer.id);
    closeSheet();
  };

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['top', 'bottom']}>
      <View className="flex-row items-center justify-between px-5 pb-2 pt-2">
        <StreakBadge count={streak.current} />
        <StatsButton onPress={() => navigation.navigate('Stats')} />
      </View>

      <View className="flex-1 items-center justify-center gap-1.5 px-7">
        <BreathingOrb />
        <View className="my-1 h-px w-10 bg-sand/40" />
        <Text className="text-center font-serif text-[24px] leading-[28px] text-brown">
          {greeting}
          {'\n'}
          <Text className="font-serif-italic text-terracotta">be still.</Text>
        </Text>
        <Text className="text-center font-sans text-xs tracking-[0.3px] text-sand">
          Your practice awaits
        </Text>
      </View>

      <View className="px-5">
        <View className="overflow-hidden rounded-[20px] border border-sand/20 bg-offwhite/80 px-3.5 pb-3.5">
          <View className="h-12 flex-row items-center justify-between">
            <Text className="font-sans-medium text-base text-brown">Your timers</Text>
            <Pressable
              onPress={() => setSheet({ type: 'new' })}
              accessibilityRole="button"
              accessibilityLabel="New timer"
              className="h-full flex-row items-center gap-1 pl-4"
            >
              <MaterialCommunityIcons name="plus" size={18} color="#A0654A" />
              <Text className="font-sans-medium text-sm text-brown">New</Text>
            </Pressable>
          </View>

          {savedTimers.length === 0 ? (
            <Pressable
              onPress={() => setSheet({ type: 'new' })}
              accessibilityRole="button"
              accessibilityLabel="Save your first timer"
              className="mb-2.5 h-[92px] items-center justify-center gap-1 rounded-2xl border-[1.5px] border-dashed border-terracotta/60"
            >
              <Text className="font-sans-medium text-sm text-brown">Save your first timer</Text>
              <Text className="font-sans text-xs text-brown/80">
                Give a time you use often a name
              </Text>
            </Pressable>
          ) : (
            <ScrollView
              className="mb-2.5"
              style={{
                flexGrow: 0,
                height: savedTimers.length > 2 ? SCROLLING_TILES_HEIGHT : undefined,
              }}
              scrollEnabled={savedTimers.length > 2}
              contentContainerStyle={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                rowGap: 10,
              }}
              showsVerticalScrollIndicator={false}
            >
              {savedTimers.map((t) => (
                <SavedTimerTile
                  key={t.id}
                  timer={t}
                  selected={t.id === selectedTimer?.id}
                  onPress={() => updateSessionDefaults({ lastTimerId: t.id })}
                  onEdit={() => setSheet({ type: 'edit', timer: t })}
                />
              ))}
            </ScrollView>
          )}

          <View className="flex-row gap-2.5">
            <ActionTile
              icon="tune-variant"
              title="Custom"
              subtitle="Set a time once"
              selected={selectedTimer == null}
              onPress={() => setSheet({ type: 'custom' })}
            />
            <ActionTile
              icon="headphones"
              title="Guided"
              subtitle="Audio meditations"
              onPress={() => setSheet({ type: 'guided' })}
            />
          </View>
        </View>
      </View>

      <View className="px-5 pb-7 pt-4">
        <BeginButton label={beginLabel} onPress={() => beginTimer(active)} />
      </View>

      {sheet?.type === 'guided' ? (
        <GuidedSheet
          selectedId={selectedPredefId}
          onSelect={(id) => updateSessionDefaults({ lastPredefinedId: id })}
          onClose={closeSheet}
          onBegin={begin}
        />
      ) : null}
      {sheet && sheet.type !== 'guided' ? (
        <TimerSheet
          mode={sheet.type}
          initial={sheet.timer ?? settings}
          onClose={closeSheet}
          onBegin={handleBeginCustom}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      ) : null}
    </SafeAreaView>
  );
}
