import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StreakBadge from '../components/StreakBadge';
import StatsButton from '../components/StatsButton';
import BreathingOrb from '../components/BreathingOrb';
import BeginButton from '../components/BeginButton';
import { SavedTimerTile, ActionTile } from '../components/TimerTile';
import TimerSheet from '../components/TimerSheet';
import ManualSessionSheet from '../components/ManualSessionSheet';
import GuidedSheet from '../components/GuidedSheet';
import LanguageButton from '../components/LanguageButton';
import LanguageSheet from '../components/LanguageSheet';
import { getCheckIn } from '../utils/checkIns';
import { todayLocalISO } from '../utils/date';
import { getPredefinedById } from '../utils/predefinedMeditations';
import useAppStore from '../store/useAppStore';
import { useStrings } from '../i18n';

// Heights of the tile area once it scrolls: whole rows, plus the top of the
// next one as a hint that there are more.
const TWO_ROWS_HEIGHT = 204;
const ONE_ROW_HEIGHT = 126;
// Usable screen heights at which two rows fit under the greeting, without and
// with its tagline, and at which one row fits with it.
const TWO_ROWS_MIN_SCREEN = 748;
const TAGLINE_MIN_SCREEN = 773;
const ONE_ROW_TAGLINE_MIN_SCREEN = 670;

export default function HomeScreen({ navigation }) {
  const t = useStrings();
  const greeting = t.home.greeting(new Date().getHours());
  const streak = useAppStore((s) => s.streak);
  const sessions = useAppStore((s) => s.sessions);
  const checkIns = useAppStore((s) => s.checkIns);
  const today = todayLocalISO();
  const checkInReady = useMemo(
    () => !!getCheckIn(checkIns, sessions, today)?.due,
    [checkIns, sessions, today]
  );
  const settings = useAppStore((s) => s.settings);
  const savedTimers = useAppStore((s) => s.savedTimers);
  const sessionDefaults = useAppStore((s) => s.sessionDefaults);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const updateSessionDefaults = useAppStore((s) => s.updateSessionDefaults);
  const addTimer = useAppStore((s) => s.addTimer);
  const updateTimer = useAppStore((s) => s.updateTimer);
  const deleteTimer = useAppStore((s) => s.deleteTimer);

  // null | { type: 'custom' | 'new' | 'guided' | 'past' | 'language' } | { type: 'edit', timer }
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
  const selectedTimer = savedTimers.find((timer) => timer.id === sessionDefaults.lastTimerId) ?? null;
  const active = selectedTimer ?? settings;
  const beginLabel = selectedTimer
    ? t.home.beginTimer(selectedTimer.name, selectedTimer.meditationTime)
    : t.home.begin(settings.meditationTime);

  const frame = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const screenHeight = frame.height - insets.top - insets.bottom;
  const twoRows = screenHeight >= TWO_ROWS_MIN_SCREEN;
  const tilesScroll = savedTimers.length > (twoRows ? 4 : 2);
  const showTagline =
    screenHeight >= (twoRows && tilesScroll ? TAGLINE_MIN_SCREEN : ONE_ROW_TAGLINE_MIN_SCREEN);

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

  const showAdded = (params) => {
    closeSheet();
    navigation.navigate('Complete', params);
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
      <View className="flex-row items-center justify-between gap-2 px-5 pb-2 pt-2">
        <StreakBadge count={streak.current} />
        <View className="flex-row gap-2">
          <StatsButton ready={checkInReady} onPress={() => navigation.navigate('Stats')} />
          <LanguageButton onPress={() => setSheet({ type: 'language' })} />
        </View>
      </View>

      <View className="flex-1 items-center justify-center gap-1.5 px-7">
        <BreathingOrb />
        <View className="my-1 h-px w-10 bg-sand/40" />
        <Text className="text-center font-serif text-[24px] leading-[28px] text-brown">
          {greeting}
          {'\n'}
          <Text className="font-serif-italic text-terracotta">{t.home.still}</Text>
        </Text>
        {showTagline ? (
          <Text className="text-center font-sans text-xs tracking-[0.3px] text-sand">
            {t.home.tagline}
          </Text>
        ) : null}
      </View>

      <View className="px-5">
        <View className="overflow-hidden rounded-[20px] border border-sand/20 bg-offwhite/80 px-3.5 pb-3.5">
          <View className="h-12 flex-row items-center justify-between">
            <Text className="font-sans-medium text-base text-brown">{t.home.timers}</Text>
            <Pressable
              onPress={() => setSheet({ type: 'new' })}
              accessibilityRole="button"
              accessibilityLabel={t.home.newTimer}
              className="h-full flex-row items-center gap-1 pl-4"
            >
              <MaterialCommunityIcons name="plus" size={18} color="#A0654A" />
              <Text className="font-sans-medium text-sm text-brown">{t.home.new}</Text>
            </Pressable>
          </View>

          {savedTimers.length === 0 ? (
            <Pressable
              onPress={() => setSheet({ type: 'new' })}
              accessibilityRole="button"
              accessibilityLabel={t.home.firstTimer}
              className="mb-2.5 h-[92px] items-center justify-center gap-1 rounded-2xl border-[1.5px] border-dashed border-terracotta/60"
            >
              <Text className="font-sans-medium text-sm text-brown">{t.home.firstTimer}</Text>
              <Text className="font-sans text-xs text-brown/80">
                {t.home.firstTimerHint}
              </Text>
            </Pressable>
          ) : (
            <ScrollView
              className="mb-2.5"
              style={[
                { flexGrow: 0 },
                tilesScroll && { height: twoRows ? TWO_ROWS_HEIGHT : ONE_ROW_HEIGHT },
              ]}
              scrollEnabled={tilesScroll}
              contentContainerStyle={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                rowGap: 10,
              }}
              showsVerticalScrollIndicator={false}
            >
              {savedTimers.map((timer, i) => (
                <SavedTimerTile
                  key={timer.id}
                  timer={timer}
                  wide={i === savedTimers.length - 1 && i % 2 === 0}
                  compact={twoRows && savedTimers.length > 2}
                  selected={timer.id === selectedTimer?.id}
                  onPress={() => updateSessionDefaults({ lastTimerId: timer.id })}
                  onEdit={() => setSheet({ type: 'edit', timer })}
                />
              ))}
            </ScrollView>
          )}

          <View className="flex-row gap-2.5">
            <ActionTile
              icon="tune-variant"
              title={t.home.custom}
              subtitle={t.home.customHint}
              selected={selectedTimer == null}
              onPress={() => setSheet({ type: 'custom' })}
            />
            <ActionTile
              icon="headphones"
              title={t.home.guided}
              subtitle={t.home.guidedHint}
              onPress={() => setSheet({ type: 'guided' })}
            />
          </View>
        </View>
      </View>

      <View className="px-5 pb-2 pt-4">
        <BeginButton label={beginLabel} onPress={() => beginTimer(active)} />
        <Pressable
          onPress={() => setSheet({ type: 'past' })}
          accessibilityRole="button"
          accessibilityLabel={t.home.addPast}
          className="mt-1 h-11 flex-row items-center justify-center gap-1.5"
        >
          <MaterialCommunityIcons name="plus" size={18} color="#A0654A" />
          <Text className="font-sans-medium text-[15px] text-brown">{t.home.addPast}</Text>
        </Pressable>
      </View>

      {sheet?.type === 'guided' ? (
        <GuidedSheet
          selectedId={selectedPredefId}
          onSelect={(id) => updateSessionDefaults({ lastPredefinedId: id })}
          onClose={closeSheet}
          onBegin={begin}
        />
      ) : null}
      {sheet?.type === 'past' ? (
        <ManualSessionSheet onClose={closeSheet} onAdded={showAdded} />
      ) : null}
      {sheet?.type === 'language' ? <LanguageSheet onClose={closeSheet} /> : null}
      {sheet && ['custom', 'new', 'edit'].includes(sheet.type) ? (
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
