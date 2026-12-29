import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import RatingRow from './RatingRow';
import SheetButton from './SheetButton';
import WordChips from './WordChips';
import { useAutoSave } from '../hooks/useAutoSave';
import useAppStore from '../store/useAppStore';
import { RATING_IDS, getScore } from '../utils/ratings';
import {
  CONTEXT,
  DIFFICULTIES,
  MAX_WORDS,
  MIND_AFTER,
  MIND_BEFORE,
  NOTE_MAX,
  NO_DIFFICULTY,
  RESPONSES,
  contextFor,
  toggleWord,
} from '../utils/sitLog';
import { useStrings } from '../i18n';

function Question({ title, hint, children }) {
  return (
    <View className="w-full gap-2.5">
      <View>
        <Text accessibilityRole="header" className="font-sans-semibold text-[15px] text-ink">
          {title}
        </Text>
        {hint ? <Text className="font-sans text-[13px] text-ink">{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

// Up to three words, numbered in the order they are tapped.
function RankedWords({ ids, words, chosen, onChange, alone }) {
  const full = chosen.filter((id) => id !== alone).length >= MAX_WORDS;
  return (
    <WordChips
      ids={ids}
      words={words}
      chosen={chosen}
      ranked={!chosen.includes(alone)}
      isDisabled={(id) => full && id !== alone}
      onPress={(id) => onChange(toggleWord(chosen, id, { alone }))}
    />
  );
}

function Difficulties({ value, onChange }) {
  const { log: t } = useStrings();
  const ids = value.map((d) => d.id);
  const setIds = (next) =>
    onChange(next.map((id) => value.find((d) => d.id === id) ?? { id }));
  const setResponse = (id, did) =>
    onChange(value.map((d) => (d.id !== id ? d : d.did === did ? { id } : { id, did })));

  return (
    <Question title={t.difficulties.question} hint={t.upToThree}>
      <RankedWords
        ids={DIFFICULTIES}
        words={t.difficulties.words}
        chosen={ids}
        alone={NO_DIFFICULTY}
        onChange={setIds}
      />
      {value
        .filter((d) => d.id !== NO_DIFFICULTY)
        .map(({ id, did }) => (
          <View key={id} testID={`response-${id}`} className="gap-2 rounded-2xl bg-offwhite/70 p-3">
            <Text className="font-sans-medium text-sm text-ink">
              {t.responses.question(t.difficulties.words[id])}
            </Text>
            <WordChips
              small
              ids={RESPONSES}
              words={t.responses.words}
              chosen={did ? [did] : []}
              onPress={(next) => setResponse(id, next)}
            />
          </View>
        ))}
    </Question>
  );
}

// What is logged after a sit, for the session with this `timestamp`. Every tap is saved
// at once, so nothing is lost if the app is closed from here. `onEdit` adds the button that
// changes its time and length.
export default function SitLog({ timestamp, onEdit }) {
  const t = useStrings();
  const session = useAppStore((s) => s.sessions.find((x) => x.timestamp === timestamp));
  const rateSession = useAppStore((s) => s.rateSession);
  const logSession = useAppStore((s) => s.logSession);
  const retrySaveSessions = useAppStore((s) => s.retrySaveSessions);
  const [saveFailed, setSaveFailed] = useState(false);
  const storedNote = session?.log?.note ?? '';
  const [note, setNote] = useState(storedNote);
  // The note as this form last knew it. The same sit can be open in two forms, and a
  // different stored note was written in the other one.
  const knownNote = useRef(storedNote);
  useEffect(() => {
    if (storedNote === knownNote.current) return;
    knownNote.current = storedNote;
    setNote(storedNote);
  }, [storedNote]);

  const track = async (saving) => {
    const { saved } = await saving;
    setSaveFailed(!saved);
  };
  const save = (patch) => track(logSession(timestamp, patch));
  const [saveNote, flushNote] = useAutoSave((text) => {
    knownNote.current = text.trim();
    save({ note: knownNote.current });
  });

  if (!session) return null;
  const { before = [], difficulties = [], after = [], context = [] } = session.log ?? {};

  const rate = (id, value) => {
    const next = { ...session.ratings };
    if (value == null) delete next[id];
    else next[id] = value;
    track(rateSession(timestamp, next));
  };

  // Changing the time replaces the session, so a note still waiting has to be saved before.
  const edit = () => {
    flushNote();
    onEdit();
  };

  return (
    <View className="w-full gap-7">
      <Difficulties value={difficulties} onChange={(next) => save({ difficulties: next })} />

      <View className="gap-3.5">
        {RATING_IDS.map((id) => (
          <RatingRow
            key={id}
            {...t.ratings[id]}
            value={getScore(session, id)}
            onChange={(value) => rate(id, value)}
          />
        ))}
      </View>

      <Question title={t.log.mind.before} hint={t.log.upToThree}>
        <RankedWords
          ids={MIND_BEFORE}
          words={t.log.mind.words}
          chosen={before}
          onChange={(next) => save({ before: next })}
        />
      </Question>

      <Question title={t.log.mind.after} hint={t.log.upToThree}>
        <RankedWords
          ids={MIND_AFTER}
          words={t.log.mind.words}
          chosen={after}
          onChange={(next) => save({ after: next })}
        />
      </Question>

      <Question title={t.log.context.question} hint={t.log.anyThatApply}>
        <WordChips
          ids={contextFor(session)}
          words={t.log.context.words}
          chosen={context}
          onPress={(id) => save({ context: toggleWord(context, id, { max: CONTEXT.length }) })}
        />
      </Question>

      <Question title={t.log.note}>
        <TextInput
          value={note}
          onChangeText={(text) => {
            setNote(text);
            saveNote(text);
          }}
          onBlur={flushNote}
          multiline
          maxLength={NOTE_MAX}
          placeholder={t.log.notePlaceholder}
          placeholderTextColor="rgba(122,70,50,0.6)"
          accessibilityLabel={t.log.note}
          className="min-h-[88px] rounded-2xl border border-brown/40 bg-offwhite/70 px-4 py-3 font-sans text-[15px] text-ink"
          style={{ textAlignVertical: 'top' }}
        />
      </Question>

      {onEdit ? (
        <View className="flex-row">
          <SheetButton label={t.sit.edit} onPress={edit} />
        </View>
      ) : null}

      {saveFailed && (
        <Pressable
          onPress={() => track(retrySaveSessions())}
          accessibilityRole="button"
          className="py-2"
        >
          <Text className="text-center font-sans text-[13px] text-ink">{t.log.notSaved}</Text>
        </Pressable>
      )}
    </View>
  );
}
