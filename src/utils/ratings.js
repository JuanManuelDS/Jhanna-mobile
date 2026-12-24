// Optional 1–5 self-ratings given after a meditation. 5 is always the "more" end.
// `id` is stored with the session, so don't rename it.
export const RATING_QUESTIONS = [
  { id: 'focus', name: 'Focus', question: 'How easy was it to stay focused?', low: 'Hard', high: 'Easy' },
  { id: 'body', name: 'Body', question: 'How clearly did you feel your body?', low: 'Barely', high: 'Clearly' },
  { id: 'metta', name: 'Metta', question: 'How easy was the metta?', low: 'Hard', high: 'Easy' },
];

export const RATING_VALUES = [1, 2, 3, 4, 5];

// A session's answer to one question, or null if it has none. For a short time
// ratings went from 1 to 10; those were saved with `outOf: 10`.
export function getScore(session, id) {
  const value = session.ratings?.[id];
  if (!value) return null;
  return session.ratings.outOf === 10 ? Math.ceil(value / 2) : value;
}
