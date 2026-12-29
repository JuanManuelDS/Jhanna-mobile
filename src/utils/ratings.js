// Optional 1–5 self-ratings given after a meditation. 5 is always the "more" end.
// These are stored with the session, so don't rename them. Their texts are in src/i18n.
export const RATING_IDS = ['equanimity', 'awareness'];

// Asked until December 2026. Only shown in the months that have them.
export const OLD_RATING_IDS = ['focus', 'body', 'metta'];

export const ALL_RATING_IDS = [...RATING_IDS, ...OLD_RATING_IDS];

export const RATING_VALUES = [1, 2, 3, 4, 5];

// A session's answer to one question, or null if it has none. For a short time
// the old ratings went from 1 to 10; those were saved with `outOf: 10`.
export function getScore(session, id) {
  const value = session.ratings?.[id];
  if (!value) return null;
  const outOfTen = session.ratings.outOf === 10 && OLD_RATING_IDS.includes(id);
  return outOfTen ? Math.ceil(value / 2) : value;
}
