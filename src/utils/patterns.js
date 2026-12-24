// Finds patterns between the ratings and when, how long and how regularly the
// sessions were. Works offline, only reads sessions, and uses every rated one.

import {
  DAY_PARTS,
  WEEKDAYS,
  addDays,
  averageOf,
  dayPartOf,
  formatDay,
  mainDayPart,
  mondayOf,
  parseISO,
  plural,
} from './insights';
import { RATING_QUESTIONS, getScore } from './ratings';

export const MIN_SCORED = 10;
const MIN_GROUP = 4;
// A difference only counts when it is at least this big on the 1–5 scale…
const MIN_GAP = 0.5;
// …and this many standard errors wide, so that a few odd sessions don't look
// like a pattern. More groups need more, as one of them is likelier to stand out
// by chance. Indexed by the number of groups.
const MIN_ERRORS = [0, 0, 2.2, 2.6, 2.8, 2.9, 3, 3.1];
// Comparing only two or three weekdays would say little about the week.
const MIN_WEEKDAYS = 5;
const TREND_WEEKS = 8;
const STEADY_GAP = 0.3;
const HIGH = 4;

const WORDS = {
  focus: { verb: 'comes easier', noun: 'your focus score' },
  body: { verb: 'is clearer', noun: 'your body score' },
  metta: { verb: 'comes easier', noun: 'your metta score' },
};
const DAY_PART_LABELS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'After midnight',
};

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const sits = (n) => plural(n, 'sit');

// Averages each group and looks for one that clearly differs. Groups with too few
// sessions are left out. Returns null when there are not two groups to compare.
export function compareGroups(groups) {
  const kept = groups
    .filter((g) => g.scores.length >= MIN_GROUP)
    .map((g) => ({ ...g, average: mean(g.scores) }));
  if (kept.length < 2) return null;

  const sorted = [...kept].sort((a, b) => b.average - a.average);
  const best = sorted[0];
  const lowest = sorted[sorted.length - 1];
  const total = kept.reduce((n, g) => n + g.scores.length, 0);
  const squares = kept.reduce(
    (sum, g) => sum + g.scores.reduce((a, v) => a + (v - g.average) ** 2, 0),
    0
  );
  const variance = squares / (total - kept.length);
  const error = Math.sqrt(variance * (1 / best.scores.length + 1 / lowest.scores.length));
  const gap = best.average - lowest.average;
  const clear = gap >= MIN_GAP - 1e-9 && gap >= MIN_ERRORS[kept.length] * error;

  return {
    best: clear ? best : null,
    lowest: clear ? lowest : null,
    bars: kept.map((g) => ({
      label: g.label,
      count: sits(g.scores.length),
      value: g.average.toFixed(1),
      share: g.average / 5,
      highlight: clear && g === best,
    })),
  };
}

// --- Patterns of one score. `rated` holds { session, score }, oldest first. ---

const scoresWhere = (rated, test) => rated.filter((r) => test(r.session)).map((r) => r.score);

// Splits lengths at round 5-minute marks, into three groups if each can have
// enough sessions and two otherwise, as evenly as possible.
export function lengthBands(durations) {
  const cuts = [];
  for (let cut = 5; cut <= Math.max(...durations); cut += 5) {
    const below = durations.filter((d) => d < cut).length;
    if (below >= MIN_GROUP && durations.length - below >= MIN_GROUP) cuts.push({ cut, below });
  }
  let best = null;
  for (const a of cuts) {
    for (const b of cuts) {
      if (b.cut <= a.cut) continue;
      const smallest = Math.min(a.below, b.below - a.below, durations.length - b.below);
      if (smallest >= MIN_GROUP && (!best || smallest > best.smallest)) {
        best = { smallest, marks: [a.cut, b.cut] };
      }
    }
  }
  if (best) return best.marks;
  for (const { cut, below } of cuts) {
    const smallest = Math.min(below, durations.length - below);
    if (!best || smallest > best.smallest) best = { smallest, marks: [cut] };
  }
  return best ? best.marks : [];
}

function lengthPattern(rated, { name, verb, noun, foot }) {
  const marks = lengthBands(rated.map((r) => r.session.duration));
  if (!marks.length) return null;
  const [low, high = low] = marks;
  const result = compareGroups([
    { label: `Under ${low} min`, when: `under ${low} min`, scores: scoresWhere(rated, (s) => s.duration < low) },
    {
      label: `${low} to ${high - 1} min`,
      when: `of ${low} to ${high - 1} min`,
      scores: scoresWhere(rated, (s) => s.duration >= low && s.duration < high),
    },
    { label: `${high} min or more`, when: `of ${high} min or more`, scores: scoresWhere(rated, (s) => s.duration >= high) },
  ]);
  return (
    result && {
      headline: result.best
        ? `${name} ${verb} in sits ${result.best.when}`
        : `Length makes no clear difference to ${noun}`,
      bars: result.bars,
      foot,
    }
  );
}

function dayPartPattern(rated, { name, verb, noun, foot }) {
  const result = compareGroups(
    Object.keys(DAY_PARTS).map((part) => ({
      label: DAY_PART_LABELS[part],
      when: DAY_PARTS[part].when,
      scores: scoresWhere(rated, (s) => dayPartOf(s) === part),
    }))
  );
  return (
    result && {
      headline: result.best
        ? `${name} ${verb} ${result.best.when}`
        : `Time of day makes no clear difference to ${noun}`,
      bars: result.bars,
      foot,
    }
  );
}

// Any session the day before counts, rated or not. The first day of practice has
// no day before it, so it is in neither group.
function regularityPattern(rated, { name, verb, noun, foot }, practised, firstDate) {
  const satBefore = (s) => practised.has(addDays(s.date, -1));
  const result = compareGroups([
    { label: 'Sat the day before', when: 'when you also sat the day before', scores: scoresWhere(rated, satBefore) },
    {
      label: 'After a day off or more',
      when: 'after a break',
      scores: scoresWhere(rated, (s) => !satBefore(s) && s.date !== firstDate),
    },
  ]);
  return (
    result && {
      headline: result.best
        ? `${name} ${verb} ${result.best.when}`
        : `A day off makes no clear difference to ${noun}`,
      bars: result.bars,
      foot,
    }
  );
}

function weekdayPattern(rated, { noun, foot }) {
  const result = compareGroups(
    [1, 2, 3, 4, 5, 6, 0].map((day) => ({
      label: WEEKDAYS[day],
      scores: scoresWhere(rated, (s) => parseISO(s.date).getDay() === day),
    }))
  );
  return (
    result?.bars.length >= MIN_WEEKDAYS && {
      headline: result.best
        ? `Best on ${result.best.label}s, lowest on ${result.lowest.label}s`
        : `The day of the week makes no clear difference to ${noun}`,
      bars: result.bars,
      foot,
    }
  );
}

// Weekly averages, from the first rated week of the last eight. The later half
// of those weeks is compared with the earlier one.
function trendPattern(rated, { id }, todayISO) {
  const monday = mondayOf(todayISO);
  const weeks = [];
  for (let i = TREND_WEEKS - 1; i >= 0; i--) {
    const from = addDays(monday, -7 * i);
    const to = addDays(from, 6);
    const scores = scoresWhere(rated, (s) => s.date >= from && s.date <= to);
    if (scores.length || weeks.length) weeks.push({ from, scores });
  }
  if (weeks.filter((w) => w.scores.length).length < 2) return null;

  const recentWeeks = Math.floor(weeks.length / 2);
  const earlier = weeks.slice(0, -recentWeeks).flatMap((w) => w.scores);
  const recent = weeks.slice(-recentWeeks).flatMap((w) => w.scores);
  const result = compareGroups([
    { label: 'earlier', scores: earlier },
    { label: 'recent', scores: recent },
  ]);

  const change = result?.best?.label;
  let headline = result ? `Your ${id} scores are steady` : `Your ${id} scores, week by week`;
  if (change === 'recent') headline = `Your ${id} scores are rising`;
  if (change === 'earlier') headline = `Your ${id} scores are lower lately`;
  const last = recentWeeks === 1 ? 'the last week' : `the last ${recentWeeks} weeks`;
  return {
    headline,
    weeks: weeks.map(({ from, scores }) => ({
      label: formatDay(from),
      average: scores.length ? mean(scores) : null,
    })),
    foot: result
      ? `Average per week. ${mean(recent).toFixed(1)} in ${last}, ${mean(earlier).toFixed(1)} before.`
      : 'Average per week',
  };
}

// --- Patterns between scores ---

// Does a high `by` go with a higher `of`?
function linkPattern(rated, by, of, headlines) {
  const both = rated.filter((s) => getScore(s, by) && getScore(s, of));
  if (both.length < MIN_SCORED) return null;
  const scores = (test) => both.filter((s) => test(getScore(s, by))).map((s) => getScore(s, of));
  const result = compareGroups([
    { label: `When ${by} was 4 or 5`, high: true, scores: scores((v) => v >= HIGH) },
    { label: `When ${by} was 3 or less`, high: false, scores: scores((v) => v < HIGH) },
  ]);
  if (!result) return null;
  let headline = headlines.none;
  if (result.best) headline = result.best.high ? headlines.together : headlines.opposite;
  return { headline, bars: result.bars, foot: `Average ${of} score, 1 to 5` };
}

function fullestPattern(rated) {
  const complete = rated.filter((s) => RATING_QUESTIONS.every(({ id }) => getScore(s, id)));
  if (complete.length < MIN_SCORED) return null;
  const isFull = (s) => RATING_QUESTIONS.every(({ id }) => getScore(s, id) >= HIGH);
  const full = complete.filter(isFull);
  const rest = complete.filter((s) => !isFull(s));
  if (!full.length) {
    return {
      headline: 'No sit has scored 4 or 5 on everything yet',
      detail: `Out of ${complete.length} with all three scores.`,
    };
  }

  const details = [];
  if (full.length >= MIN_GROUP) {
    const length = `They lasted ${averageOf(full)} min on average`;
    details.push(rest.length >= MIN_GROUP ? `${length}, the others ${averageOf(rest)} min.` : `${length}.`);
    const main = mainDayPart(full);
    const count = main?.count === full.length ? `All ${main.count}` : `${main?.count} of the ${full.length}`;
    if (main) details.push(`${count} started ${DAY_PARTS[main.part].when}.`);
  }
  return {
    headline: `${full.length} of ${complete.length} sits scored 4 or 5 on everything`,
    detail: details.join(' ') || 'What they have in common will show here once there are a few more.',
  };
}

// How much each score moves, on average, from one rated session to the next.
function steadinessPattern(rated) {
  const changes = RATING_QUESTIONS.map(({ id, name }) => {
    const scores = rated.map((s) => getScore(s, id)).filter(Boolean);
    if (scores.length < MIN_SCORED) return null;
    return { name, count: sits(scores.length), change: mean(scores.slice(1).map((v, i) => Math.abs(v - scores[i]))) };
  });
  if (changes.includes(null)) return null;

  const sorted = [...changes].sort((a, b) => b.change - a.change);
  const most = sorted[0].change - sorted[1].change >= STEADY_GAP ? sorted[0] : null;
  const scale = Math.max(sorted[0].change, 1);
  return {
    headline: most
      ? `${most.name} changes most from sit to sit`
      : 'Your scores change about as much as each other',
    bars: changes.map((c) => ({
      label: c.name,
      count: c.count,
      value: c.change.toFixed(1),
      share: c.change / scale,
      highlight: c === most,
    })),
    foot: 'Average change from one sit to the next, in points',
  };
}

// --- All of them ---

// Splits [title, pattern] pairs into what can be shown and what has to wait.
function arrange(entries) {
  return {
    patterns: entries.filter(([, p]) => p).map(([title, p]) => ({ title, ...p })),
    waiting: entries.filter(([, p]) => !p).map(([title]) => title),
  };
}

// `missing` is how many more rated sessions are needed before anything shows.
export function getPatterns(sessions, todayISO) {
  const sorted = [...sessions].sort((a, b) => a.timestamp - b.timestamp);
  const rated = sorted.filter((s) => RATING_QUESTIONS.some(({ id }) => getScore(s, id)));
  const missing = Math.max(MIN_SCORED - rated.length, 0);
  if (missing) return { scored: rated.length, missing };

  const practised = new Set(sessions.map((s) => s.date));
  const firstDate = [...practised].sort()[0];

  const byScore = {};
  for (const { id, name } of RATING_QUESTIONS) {
    const own = rated
      .filter((s) => getScore(s, id))
      .map((session) => ({ session, score: getScore(session, id) }));
    const words = { id, name, ...WORDS[id], foot: `Average ${id} score, 1 to 5` };
    const enough = own.length >= MIN_SCORED;
    byScore[id] = arrange([
      ['Trend', enough && trendPattern(own, words, todayISO)],
      ['Session length', enough && lengthPattern(own, words)],
      ['Time of day', enough && dayPartPattern(own, words)],
      ['Regularity', enough && regularityPattern(own, words, practised, firstDate)],
      ['Day of the week', enough && weekdayPattern(own, words)],
    ]);
  }

  return {
    scored: rated.length,
    missing,
    byScore,
    between: arrange([
      [
        'Focus and metta',
        linkPattern(rated, 'focus', 'metta', {
          together: 'Metta is easier when you were focused',
          opposite: 'Metta is easier when focus was hard',
          none: 'Your metta doesn’t clearly follow your focus',
        }),
      ],
      [
        'Body and focus',
        linkPattern(rated, 'body', 'focus', {
          together: 'Focus is easier when you feel your body',
          opposite: 'Focus is easier when you feel your body less',
          none: 'Your focus doesn’t clearly follow your body',
        }),
      ],
      ['Your fullest sits', fullestPattern(rated)],
      ['Steadiness', steadinessPattern(rated)],
    ]),
  };
}
