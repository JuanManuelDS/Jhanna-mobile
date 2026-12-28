// Optional 1–5 self-ratings given after a meditation. 5 is always the "more" end.
// These are stored with the session, so don't rename them. Their texts are in src/i18n.
export const RATING_IDS = ['focus', 'body', 'metta'];

export const RATING_VALUES = [1, 2, 3, 4, 5];

// A session's answer to one question, or null if it has none. For a short time
// ratings went from 1 to 10; those were saved with `outOf: 10`.
export function getScore(session, id) {
  const value = session.ratings?.[id];
  if (!value) return null;
  return session.ratings.outOf === 10 ? Math.ceil(value / 2) : value;
}
