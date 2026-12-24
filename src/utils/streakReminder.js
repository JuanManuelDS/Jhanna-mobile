import { getStrings } from '../i18n';
import { computeStreakFromSessions, offsetDate } from './streak';

export const REMINDER_HOUR = 20;
const MIN_STREAK = 6;
const STREAK_REMINDER_MIN = 15;
const MILESTONES = [30, 50, 100, 365];

// A phrase is known by its group and position, such as "streak.2", so that it can be
// said in the language in use. The texts are in src/i18n.
const idsOf = (group) => getStrings().reminders[group].map((_, i) => `${group}.${i}`);
const textOf = (id) => {
  const [group, position] = id.split('.');
  return getStrings().reminders[group][position];
};

export function phrasesFor(streak) {
  if (streak < MIN_STREAK) return [];
  if (MILESTONES.includes(streak + 1)) return idsOf('milestone');
  // From here on the two groups take turns, one day each.
  if (streak >= STREAK_REMINDER_MIN && streak % 2 === 1) return idsOf('streak');
  return idsOf('encouragement');
}

export function pickPhrase(streak, previous) {
  const options = phrasesFor(streak).filter((p) => p !== previous);
  return options[Math.floor(Math.random() * options.length)];
}

export function fillPhrase(phrase, streak) {
  return textOf(phrase)
    .replaceAll('{n+1}', String(streak + 1))
    .replaceAll('{n}', String(streak));
}

// The only evening that can need a reminder is the one after the last day with a
// session: before it the user has already meditated, after it the streak is gone.
// Returns null when there is nothing to remind about.
export function planReminder(sessions, now = new Date()) {
  if (sessions.length === 0) return null;
  const lastDate = sessions.reduce((max, s) => (s.date > max ? s.date : max), '');
  const streak = computeStreakFromSessions(sessions, lastDate).current;
  if (streak < MIN_STREAK) return null;

  const date = offsetDate(lastDate, 1);
  const at = new Date(`${date}T00:00:00`);
  at.setHours(REMINDER_HOUR);
  if (at <= now) return null;
  return { date, timestamp: at.getTime(), streak };
}
