import { useEffect, useRef, useState, useCallback } from 'react';
import { Alert, View, StyleSheet, BackHandler, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { phaseAt } from '../utils/timer';
import { useBells } from '../hooks/useBells';
import { usePredefinedAudio } from '../hooks/usePredefinedAudio';
import { useSessionClock } from '../hooks/useSessionClock';
import { NONE_BELL } from '../utils/bells';
import * as sessionService from '../services/sessionService';
import { getDisplayedBellNotificationIds } from '../services/notifeeService';
import CircularTimer from '../components/CircularTimer';
import PhaseLabel from '../components/PhaseLabel';
import PhaseDots from '../components/PhaseDots';
import PausedIndicator from '../components/PausedIndicator';
import SessionControls from '../components/SessionControls';
import StopConfirmModal from '../components/StopConfirmModal';
import DiscardConfirmModal from '../components/DiscardConfirmModal';
import useAppStore from '../store/useAppStore';

export default function SessionScreen({ route, navigation }) {
  const {
    prepSeconds,
    prepTime,
    meditationTime = 10,
    startBell,
    endBell,
    predefined,
  } = route.params ?? {};
  const isPredefined = !!predefined;
  const prepSec = typeof prepSeconds === 'number'
    ? prepSeconds
    : (prepTime ?? 1) * 60;
  const medSec = meditationTime * 60;

  const commitCompletedSession = useAppStore((s) => s.commitCompletedSession);
  const retrySaveSessions = useAppStore((s) => s.retrySaveSessions);
  const insets = useSafeAreaInsets();

  // Timestamp-anchored elapsed seconds — correct even after screen-off/background
  const elapsedSec = useSessionClock();

  const [isPaused, setIsPaused] = useState(false);
  const [stopModalVisible, setStopModalVisible] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [phaseKey, setPhaseKey] = useState(0);

  const endBellPlayedRef = useRef(false);
  const endingRef = useRef(false);
  const sessionStartedRef = useRef(false);
  const wasPausedBeforeStopRef = useRef(false);
  const showNextModalRef = useRef(null);

  // For predefined sessions pass NONE_BELL so useBells short-circuits loading
  const { playStartBell, playEndBell } = useBells(
    isPredefined
      ? { startBell: NONE_BELL, endBell: NONE_BELL }
      : { startBell, endBell }
  );

  const { phase, remainingSeconds, overtimeSeconds } = phaseAt(prepSec, medSec, elapsedSec);
  const phaseDurationSec = phase === 'preparation' ? prepSec : medSec;
  const showExtraTimeSplit = overtimeSeconds >= 60;

  const ringBell = useCallback(() => {
    setRinging(true);
    setTimeout(() => setRinging(false), 750);
  }, []);

  // How late (in seconds) an elapsed reading can be past the true bell moment
  // before we treat it as "stale" — i.e. we were frozen/backgrounded when the
  // bell should have fired, so the OS backup notification may have already
  // handled it and we must check before replaying in-app.
  const STALE_THRESHOLD_SEC = 3;

  // ── Session lifecycle ──────────────────────────────────────────────────────
  useEffect(() => {
    if (sessionStartedRef.current) return;
    sessionStartedRef.current = true;

    sessionService
      .start({ prepSec, medSec, startBell, endBell, isPredefined })
      .catch((e) => console.warn('sessionService.start failed:', e));

    // A prep=0 session never goes through a preparation→meditation phase
    // transition, so the normal start-bell effect below never fires.
    if (prepSec === 0 && !isPredefined) {
      ringBell();
      playStartBell();
    }

    return () => {
      // Safety net: stop if unmounted without going through the user-stop path
      if (!endingRef.current) {
        sessionService.stop().catch(() => {});
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Phase transitions ──────────────────────────────────────────────────────
  const prevPhaseRef = useRef(phase);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;

    if (prev === 'preparation' && phase === 'meditation') {
      if (!isPredefined) {
        const isStale = elapsedSec - prepSec > STALE_THRESHOLD_SEC;
        if (isStale) {
          getDisplayedBellNotificationIds().then((ids) => {
            if (!ids.includes('bell-prep')) {
              ringBell();
              playStartBell();
            }
          });
        } else {
          ringBell();
          playStartBell();
        }
      }
      sessionService.updatePhase();
      setPhaseKey((k) => k + 1);
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── End-of-meditation bell (once at the original end mark) ────────────────
  useEffect(() => {
    if (endBellPlayedRef.current) return;
    if (phase !== 'meditation') return;
    if (elapsedSec < prepSec + medSec) return;
    endBellPlayedRef.current = true;
    if (!isPredefined) {
      const isStale = elapsedSec - (prepSec + medSec) > STALE_THRESHOLD_SEC;
      if (isStale) {
        getDisplayedBellNotificationIds().then((ids) => {
          if (!ids.includes('bell-end')) {
            ringBell();
            playEndBell();
          }
        });
      } else {
        ringBell();
        playEndBell();
      }
    }
  }, [phase, elapsedSec, prepSec, medSec, isPredefined, ringBell, playEndBell]);

  const medElapsedSec = Math.max(0, elapsedSec - prepSec);
  const inMeditationPhase = phase === 'meditation';

  usePredefinedAudio({
    predefined: isPredefined ? predefined : null,
    isPaused,
    inMeditationPhase,
    medElapsedSec,
  });

  // iOS can't open a modal while another is still closing: the new one never appears,
  // and without the stop modal the session can't be saved. So wait for onDismiss,
  // which only exists on iOS.
  const switchModal = (setClosing, setOpening) => {
    setClosing(false);
    if (Platform.OS === 'ios') {
      showNextModalRef.current = () => setOpening(true);
    } else {
      setOpening(true);
    }
  };

  const handleModalDismissed = () => {
    const showNext = showNextModalRef.current;
    showNextModalRef.current = null;
    showNext?.();
  };

  // ── Back-button handler ────────────────────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      const onBack = () => {
        if (discardModalVisible) {
          setDiscardModalVisible(false);
          setStopModalVisible(true);
        } else if (stopModalVisible) {
          setStopModalVisible(false);
          if (!wasPausedBeforeStopRef.current) {
            sessionService.resume().catch(() => {});
            setIsPaused(false);
          }
        } else {
          wasPausedBeforeStopRef.current = isPaused;
          if (!isPaused) sessionService.pause().catch(() => {});
          setIsPaused(true);
          setStopModalVisible(true);
        }
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
      return () => sub.remove();
    }, [stopModalVisible, discardModalVisible, isPaused])
  );

  // ── Control handlers ───────────────────────────────────────────────────────
  const handlePauseResume = () => {
    const next = !isPaused;
    setIsPaused(next);
    if (next) {
      sessionService.pause().catch(() => {});
    } else {
      sessionService.resume().catch(() => {});
    }
  };

  const handleStop = () => {
    showNextModalRef.current = null;
    wasPausedBeforeStopRef.current = isPaused;
    if (!isPaused) sessionService.pause().catch(() => {});
    setIsPaused(true);
    setStopModalVisible(true);
  };

  const handleContinue = () => {
    setStopModalVisible(false);
    if (!wasPausedBeforeStopRef.current) {
      sessionService.resume().catch(() => {});
      setIsPaused(false);
    }
  };

  const handleDiscardRequest = () => {
    switchModal(setStopModalVisible, setDiscardModalVisible);
  };

  const handleDiscardCancel = () => {
    switchModal(setDiscardModalVisible, setStopModalVisible);
  };

  const handleDiscardConfirm = () => {
    if (endingRef.current) return;
    endingRef.current = true;
    sessionService.stop().catch(() => {});
    navigation.popToTop();
  };

  const commitAndComplete = (meditatedSec) => {
    if (endingRef.current) return;
    endingRef.current = true;

    sessionService.stop().catch(() => {});

    if (meditatedSec > 0) {
      const durationMinutes = Math.max(1, Math.floor(meditatedSec / 60));
      const showComplete = (result) => {
        navigation.replace('Complete', {
          duration: durationMinutes,
          streakCount: result.streak.current,
          date: new Date().toISOString(),
        });
      };
      const handleSaveResult = (result) => {
        if (result.saved) {
          showComplete(result);
          return;
        }
        Alert.alert(
          'Session not saved',
          "Your phone couldn't save this session. Free up some storage and try again before closing the app.",
          [
            { text: 'Continue', style: 'cancel', onPress: () => showComplete(result) },
            { text: 'Try again', onPress: () => retrySaveSessions().then(handleSaveResult) },
          ],
          { cancelable: false }
        );
      };
      commitCompletedSession({ durationMinutes }).then(handleSaveResult);
      return;
    }

    // Stopped during prep — nothing to save
    setStopModalVisible(false);
    navigation.popToTop();
  };

  const handleEndSession = () => {
    commitAndComplete(Math.max(0, elapsedSec - prepSec));
  };

  const handleSaveWithoutExtra = () => {
    commitAndComplete(Math.min(medSec, Math.max(0, elapsedSec - prepSec)));
  };

  if (medSec === 0) {
    navigation.popToTop();
    return null;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <PhaseLabel phase={phase} ringing={ringing} phaseKey={phaseKey} />
      </View>

      <View style={styles.middle}>
        <View style={styles.timerWrapper}>
          <CircularTimer
            phaseDurationSec={phaseDurationSec}
            remainingSec={remainingSeconds}
            overtimeSec={overtimeSeconds}
            isPaused={isPaused}
            phaseKey={phaseKey}
          />
        </View>

        <PhaseDots activePhase={phase} />

        {isPaused && <PausedIndicator />}
      </View>

      <SessionControls
        isRunning={!isPaused}
        onPauseResume={handlePauseResume}
        onStop={handleStop}
        bottomOffset={insets.bottom + 24}
      />

      <StopConfirmModal
        visible={stopModalVisible}
        onConfirm={handleEndSession}
        onDiscard={handleDiscardRequest}
        onCancel={handleContinue}
        onDismiss={handleModalDismissed}
        showExtraTimeSplit={showExtraTimeSplit}
        onSaveWithoutExtra={handleSaveWithoutExtra}
      />

      <DiscardConfirmModal
        visible={discardModalVisible}
        onConfirm={handleDiscardConfirm}
        onCancel={handleDiscardCancel}
        onDismiss={handleModalDismissed}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5E6D3',
    alignItems: 'center',
  },
  top: {
    alignItems: 'center',
    marginTop: 28,
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 100,
  },
  timerWrapper: {
    position: 'relative',
  },
});
