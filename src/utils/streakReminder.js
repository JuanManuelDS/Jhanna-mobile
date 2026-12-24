import { computeStreakFromSessions, offsetDate } from './streak';

export const REMINDER_HOUR = 20;
const MIN_STREAK = 6;
const STREAK_REMINDER_MIN = 15;
const MILESTONES = [30, 50, 100, 365];

// {n} is the current streak, {n+1} what it becomes after today's session.
export const ENCOURAGEMENT = [
  'Your cushion is waiting. Even five minutes counts.',
  "{n} days of showing up for yourself. Ready for today's sit?",
  'The day is winding down. A good moment to sit.',
  'Busy day? Take a few quiet minutes before it ends.',
  "You don't need a perfect session. Just sit.",
  'Perfect is the enemy of good. Just sit.',
];

export const STREAK_REMINDER = [
  '{n} days in a row. Keep it going with a short sit tonight.',
  'Your {n}-day streak is still alive. A few minutes will keep it.',
  "You've built {n} days of practice. Don't let today slip by.",
  "{n} days didn't happen by accident. Sit tonight and make it {n+1}.",
  "There's still time today to protect your {n}-day streak.",
];

export const MILESTONE = [
  'Tonight could be day {n+1}. Sit to get there.',
  'One sit tonight and you reach {n+1} days.',
];

export function phrasesFor(streak) {
  if (streak < MIN_STREAK) return [];
  if (MILESTONES.includes(streak + 1)) return MILESTONE;
  // From here on the two groups take turns, one day each.
  if (streak >= STREAK_REMINDER_MIN && streak % 2 === 1) return STREAK_REMINDER;
  return ENCOURAGEMENT;
}

export function pickPhrase(streak, previous) {
  const options = phrasesFor(streak).filter((p) => p !== previous);
  return options[Math.floor(Math.random() * options.length)];
}

export function fillPhrase(phrase, streak) {
  return phrase.replaceAll('{n+1}', String(streak + 1)).replaceAll('{n}', String(streak));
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
