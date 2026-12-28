import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import BottomSheet from './BottomSheet';
import BeginButton from './BeginButton';
import PredefinedMeditationCard from './PredefinedMeditationCard';
import {
  PREDEFINED_MEDITATIONS,
  PREDEFINED_KIND,
  getPredefinedById,
  getPredefinedAudioDurationMs,
  computeAudioStartOffsetSec,
} from '../utils/predefinedMeditations';
import { useStrings } from '../i18n';

export default function GuidedSheet({ selectedId, onSelect, onClose, onBegin }) {
  const t = useStrings();
  const [instrAudioMsById, setInstrAudioMsById] = useState({});
  const beginningRef = useRef(false);
  const closedRef = useRef(false);

  // Preload audio durations for instruction-style entries, where the
  // meditation length IS the audio length.
  useEffect(() => {
    closedRef.current = false;
    PREDEFINED_MEDITATIONS.filter(
      (m) => m.kind === PREDEFINED_KIND.SHORT_INSTRUCTIONS && m.meditationTime == null
    ).forEach((m) => {
      getPredefinedAudioDurationMs(m.id).then((ms) => {
        if (!closedRef.current && ms != null) {
          setInstrAudioMsById((prev) => ({ ...prev, [m.id]: ms }));
        }
      });
    });
    return () => {
      closedRef.current = true;
    };
  }, []);

  const cards = useMemo(
    () =>
      PREDEFINED_MEDITATIONS.map((m) => {
        if (m.kind === PREDEFINED_KIND.SHORT_INSTRUCTIONS && m.meditationTime == null) {
          const ms = instrAudioMsById[m.id];
          const minutes = ms != null ? Math.max(1, Math.ceil(ms / 60000)) : null;
          return { ...m, meditationTime: minutes };
        }
        return m;
      }),
    [instrAudioMsById]
  );

  const handleBegin = async () => {
    const m = getPredefinedById(selectedId);
    if (!m || beginningRef.current) return;
    beginningRef.current = true;
    try {
      const isShort = m.kind === PREDEFINED_KIND.SHORT_INSTRUCTIONS;
      const audioMs = await getPredefinedAudioDurationMs(m.id);
      // The sheet was dismissed while the audio was loading.
      if (closedRef.current) return;
      const audioSec = audioMs ? Math.round(audioMs / 1000) : null;

      // For Short Instructions the meditation length IS the audio length.
      // If we can't read it, don't silently start a 1-minute session.
      if (isShort && !audioMs) {
        Alert.alert(t.guided.errorTitle, t.guided.errorText);
        return;
      }

      onBegin({
        prepSeconds: m.prepTime,
        meditationTime: isShort ? Math.max(1, Math.ceil(audioMs / 60000)) : 60,
        predefined: {
          id: m.id,
          kind: m.kind,
          audioDurationSec: audioSec,
          audioStartOffsetSec: computeAudioStartOffsetSec(m.kind, audioSec ?? 0),
          endsWithAudio: isShort,
        },
      });
    } finally {
      beginningRef.current = false;
    }
  };

  return (
    <BottomSheet
      title={t.guided.title}
      onClose={onClose}
      footer={
        <BeginButton
          label={t.guided.begin}
          onPress={handleBegin}
          disabled={selectedId == null}
        />
      }
    >
      {cards.map((m) => (
        <PredefinedMeditationCard
          key={m.id}
          meditation={m}
          selected={m.id === selectedId}
          onPress={() => onSelect(m.id === selectedId ? null : m.id)}
        />
      ))}
    </BottomSheet>
  );
}
