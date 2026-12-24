// Optional 1–10 self-ratings given after a meditation. 10 is always the "more" end.
// `id` is stored with the session, so don't rename it.
export const RATING_QUESTIONS = [
  { id: 'focus', name: 'Focus', question: 'How easy was it to stay focused?', low: 'Hard', high: 'Easy' },
  { id: 'body', name: 'Body', question: 'How clearly did you feel your body?', low: 'Barely', high: 'Clearly' },
  { id: 'metta', name: 'Metta', question: 'How easy was the metta?', low: 'Hard', high: 'Easy' },
];

export const RATING_MAX = 10;
export const RATING_VALUES = Array.from({ length: RATING_MAX }, (_, i) => i + 1);

// The first ratings went from 1 to 5 and were saved without `outOf`.
const FIRST_RATING_MAX = 5;

// A session's answer to one question on the 1–10 scale, or null if it has none.
export function getScore(session, id) {
  const value = session.ratings?.[id];
  if (!value) return null;
  return (value * RATING_MAX) / (session.ratings.outOf ?? FIRST_RATING_MAX);
}
