// What is logged after a sit, apart from its scores. Everything is optional:
//
//   before, after   how the mind was, most important first
//   difficulties    [{ id, did }], most important first. `did` is what was done about it
//   context         what the day was like
//   note            free text
//
// The ids are stored with the session, so don't rename them. Their texts are in src/i18n.

import { dayPartOf } from './insights';
import { RATING_IDS, getScore } from './ratings';

export const MAX_WORDS = 3;
export const NOTE_MAX = 1000;

const MIND = ['calm', 'agitated', 'dull', 'sleepy', 'heavy'];
export const MIND_BEFORE = MIND;
export const MIND_AFTER = [...MIND, 'balanced'];

// Tapping it clears the others.
export const NO_DIFFICULTY = 'none';
export const DIFFICULTIES = [
  'wandering',
  'restlessness',
  'sleepiness',
  'pain',
  'craving',
  'aversion',
  'doubt',
  NO_DIFFICULTY,
];
export const RESPONSES = ['vipassana', 'anapana', 'harderBreath', 'posture', 'carriedAway'];

const MORNING_CONTEXT = ['sleptWell', 'sleptBadly', 'shortNight', 'wokeRested'];
const EVENING_CONTEXT = ['workedALot', 'trainedHard', 'stressfulDay', 'conflict', 'restfulDay'];
const ANY_CONTEXT = ['unwell', 'ateRecently'];
export const CONTEXT = [...MORNING_CONTEXT, ...EVENING_CONTEXT, ...ANY_CONTEXT];

// The app only plans two sits a day: from 4:00 to noon is the morning one, and
// anything later the evening one.
export const sitPartOf = (session) => (dayPartOf(session) === 'morning' ? 'morning' : 'evening');

// The words that fit the time of the sit, and any other already chosen: changing
// the time of a sit must not hide them.
export function contextFor(session) {
  const chosen = session.log?.context ?? [];
  const fitting = sitPartOf(session) === 'morning' ? MORNING_CONTEXT : EVENING_CONTEXT;
  return CONTEXT.filter((id) => [...fitting, ...ANY_CONTEXT, ...chosen].includes(id));
}

// The words chosen after tapping `id`, in the order they were tapped.
export function toggleWord(chosen, id, { max = MAX_WORDS, alone } = {}) {
  if (chosen.includes(id)) return chosen.filter((other) => other !== id);
  if (id === alone) return [id];
  const others = chosen.filter((other) => other !== alone);
  return others.length < max ? [...others, id] : chosen;
}

// Without its empty parts.
export function cleanLog(log) {
  return Object.fromEntries(Object.entries(log).filter(([, value]) => value?.length > 0));
}

export function isLogged(session) {
  return (
    Object.keys(session.log ?? {}).length > 0 || RATING_IDS.some((id) => getScore(session, id))
  );
}
