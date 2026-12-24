// Finds patterns between the ratings and when, how long and how regularly the
// sessions were, and says them in one sentence each. Works offline, only reads
// sessions, and uses every rated one, whichever period the screen shows.

import {
  DAY_PARTS,
  WEEKDAYS,
  addDays,
  averageOf,
  dayPartOf,
  mondayOf,
  parseISO,
} from './insights';
import { RATING_QUESTIONS, getScore } from './ratings';

export const MIN_SCORED = 5;
const MIN_GROUP = 3;
// Comparing only two or three weekdays would say little about the week.
const MIN_WEEKDAYS = 5;
const TREND_WEEKS = 8;
const HIGH = 4;

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const IDS = RATING_QUESTIONS.map(({ id }) => id);
const NAMES = Object.fromEntries(RATING_QUESTIONS.map(({ id, name }) => [id, name]));

// --- What counts as a pattern ---

// How many standard errors wide a difference must be, by number of groups. Many
// comparisons are made at once, so this is strict, or chance would often look
// like a pattern.
const MIN_ERRORS = { 2: 2.65, 3: 3, 4: 3.2, 5: 3.4, 6: 3.5, 7: 3.6 };

// A few equal scores in a row don't mean that scores never vary, so the spread
// is never taken to be smaller than `spread`.
const SCORES = { gap: 0.5, spread: 0.5 };
const SHARES = { gap: 0.3, spread: 0.3 };
const MINUTES = { gap: 5, spread: 5 };

// Compares groups of { values, ...anything }. Returns null when there are not
// two groups with enough sessions, and otherwise the highest and lowest group
// with their averages, and whether they clearly differ.
export function compareGroups(groups, { gap, spread } = SCORES) {
  const kept = groups
    .filter((g) => g.values.length >= MIN_GROUP)
    .map((g) => ({ ...g, average: mean(g.values) }))
    .sort((a, b) => b.average - a.average);
  if (kept.length < 2) return null;

  const best = kept[0];
  const lowest = kept[kept.length - 1];
  const squares = kept.flatMap((g) => g.values.map((v) => (v - g.average) ** 2));
  const freedom = squares.length - kept.length;
  const variance = Math.max(squares.reduce((a, b) => a + b, 0) / freedom, spread ** 2);
  const error = Math.sqrt(variance * (1 / best.values.length + 1 / lowest.values.length));
  // With few sessions the spread itself is uncertain, so ask for more.
  const needed = MIN_ERRORS[kept.length] * (1 + 1.5 / freedom);
  const difference = best.average - lowest.average;
  return {
    best,
    lowest,
    groups: kept.length,
    clear: difference >= gap - 1e-9 && difference >= needed * error,
  };
}

// --- Statistics that look at focus, body and metta side by side ---

const BETTER = {
  focus: (when) => `You’re more focused ${when}`,
  body: (when) => `You feel your body more ${when}`,
  metta: (when) => `Metta is easier ${when}`,
};

// `groupsOf(rated)` splits the sessions into { when, at, test }: `when` ends the
// sentence and `at` follows a number.
function compareScores(rated, groupsOf, { minGroups = 2 } = {}) {
  const results = IDS.map((id) => {
    const own = rated.filter((s) => getScore(s, id));
    const groups = groupsOf(own).map((g) => ({
      ...g,
      values: own.filter(g.test).map((s) => getScore(s, id)),
    }));
    const result = compareGroups(groups);
    return result && result.groups >= minGroups ? { id, ...result } : null;
  }).filter(Boolean);
  return { compared: results.length > 0, clear: results.filter((r) => r.clear) };
}

// "Focus 4.1 in the morning, 2.8 in the evening. Metta 4.3 and 3.5."
function describe(clear) {
  const [first] = clear;
  return clear
    .map(({ id, best, lowest }) => {
      const [high, low] = [best, lowest].map((g) => g.average.toFixed(1));
      const sameGroups = best.at === first.best.at && lowest.at === first.lowest.at;
      return id !== first.id && sameGroups
        ? `${NAMES[id]} ${high} and ${low}.`
        : `${NAMES[id]} ${high} ${best.at}, ${low} ${lowest.at}.`;
    })
    .join(' ');
}

function sideBySide(name, { compared, clear }, { icon, same, needs }) {
  if (!clear.length) return { name, detail: compared ? same : needs };
  const { id, best } = clear[0];
  return {
    name,
    icon: best.icon ?? icon,
    title: BETTER[id](best.when),
    detail: describe(clear),
  };
}

function timeOfDay(rated) {
  const parts = Object.entries(DAY_PARTS).map(([part, { when, icon }]) => ({
    when,
    at: when,
    icon,
    test: (s) => dayPartOf(s) === part,
  }));
  return sideBySide('Time of day', compareScores(rated, () => parts), {
    same: 'Your scores are about the same at every time of day.',
    needs: 'Needs a few scored sits at two different times of day.',
  });
}

// Splits lengths at round 5-minute marks, into three groups if each can have
// enough sessions and two otherwise, as evenly as possible.
export function lengthMarks(durations) {
  const cuts = [];
  for (let cut = 5; cut <= Math.max(...durations, 0); cut += 5) {
    const below = durations.filter((d) => d < cut).length;
    if (below >= MIN_GROUP && durations.length - below >= MIN_GROUP) cuts.push({ cut, below });
  }
  let best = null;
  const consider = (marks, sizes) => {
    const smallest = Math.min(...sizes);
    if (smallest >= MIN_GROUP && (!best || smallest > best.smallest)) best = { marks, smallest };
  };
  for (const a of cuts) {
    for (const b of cuts) {
      if (b.cut > a.cut) {
        consider([a.cut, b.cut], [a.below, b.below - a.below, durations.length - b.below]);
      }
    }
  }
  if (!best) for (const { cut, below } of cuts) consider([cut], [below, durations.length - below]);
  return best ? best.marks : [];
}

function sessionLength(rated) {
  const groupsOf = (own) => {
    const marks = lengthMarks(own.map((s) => s.duration));
    if (!marks.length) return [];
    const low = marks[0];
    const high = marks[marks.length - 1];
    return [
      { when: 'in shorter sits', at: `under ${low} min`, test: (s) => s.duration < low },
      {
        when: `in sits of ${low} to ${high - 1} min`,
        at: `from ${low} to ${high - 1} min`,
        test: (s) => s.duration >= low && s.duration < high,
      },
      { when: 'in longer sits', at: `from ${high} min on`, test: (s) => s.duration >= high },
    ];
  };
  return sideBySide('Session length', compareScores(rated, groupsOf), {
    icon: 'clock-outline',
    same: 'Your scores are about the same in shorter and longer sits.',
    needs: 'Needs a few more scored sits of different lengths.',
  });
}

// Any session the day before counts, rated or not. The first day of practice has
// no day before it, so it is in neither group.
function regularity(rated, sessions) {
  const practised = new Set(sessions.map((s) => s.date));
  const firstDate = [...practised].sort()[0];
  const satBefore = (s) => practised.has(addDays(s.date, -1));
  const groups = [
    { when: 'when you sat the day before', at: 'after sitting the day before', test: satBefore },
    { when: 'after a day off', at: 'after a day off', test: (s) => !satBefore(s) && s.date !== firstDate },
  ];
  return sideBySide('Regularity', compareScores(rated, () => groups), {
    icon: 'calendar-check-outline',
    same: 'Your scores are about the same whether or not you sat the day before.',
    needs: 'Needs a few scored sits after a day off, and a few without one.',
  });
}

function dayOfWeek(rated) {
  const groups = WEEKDAYS.map((name, day) => ({
    when: `on ${name}s`,
    at: `on ${name}s`,
    test: (s) => parseISO(s.date).getDay() === day,
  }));
  return sideBySide('Day of the week', compareScores(rated, () => groups, { minGroups: MIN_WEEKDAYS }), {
    icon: 'calendar-week',
    same: 'No day stands out for any score.',
    needs: 'Needs a few weeks of scored sits.',
  });
}

const RISING = { focus: 'Your focus is rising', body: 'You feel your body more lately', metta: 'Metta is getting easier' };
const FALLING = { focus: 'Your focus is lower lately', body: 'You feel your body less lately', metta: 'Metta is harder lately' };

// Compares the later half of the last eight weeks with the earlier one, starting
// from the first rated week.
function trend(rated, todayISO) {
  const name = 'Trend';
  const monday = mondayOf(todayISO);
  const from = addDays(monday, -7 * (TREND_WEEKS - 1));
  const inWindow = rated.filter((s) => s.date >= from);
  const weekOf = (s) => Math.round((parseISO(monday) - parseISO(mondayOf(s.date))) / (7 * 86400000));
  const weeks = Math.max(...inWindow.map(weekOf), 0) + 1;
  const recentWeeks = Math.floor(weeks / 2);
  const at = recentWeeks === 1 ? 'this week' : `in the last ${recentWeeks} weeks`;
  const groups = [
    { recent: true, at, test: (s) => weekOf(s) < recentWeeks },
    { recent: false, at: 'before', test: (s) => weekOf(s) >= recentWeeks },
  ];
  const { compared, clear } = compareScores(inWindow, () => groups);
  if (!clear.length) {
    return {
      name,
      detail: compared
        ? 'Your scores have been steady over the last weeks.'
        : 'Needs a few scored sits in two different weeks.',
    };
  }
  const { id, best } = clear[0];
  return {
    name,
    icon: best.recent ? 'trending-up' : 'trending-down',
    title: (best.recent ? RISING : FALLING)[id],
    detail: describe(clear),
  };
}

// --- Statistics between scores ---

// Does a high `by` go with a higher `of`?
function link(name, rated, by, of, texts) {
  const both = rated.filter((s) => getScore(s, by) && getScore(s, of));
  const values = (test) => both.filter((s) => test(getScore(s, by))).map((s) => getScore(s, of));
  const result = compareGroups([
    { high: true, values: values((v) => v >= HIGH) },
    { high: false, values: values((v) => v < HIGH) },
  ]);
  if (!result) return { name, detail: `Needs a few scored sits with a high ${by} and a few with a low one.` };
  if (!result.clear) return { name, detail: texts.same };
  const { best, lowest } = result;
  const [whenHigh, whenLow] = best.high ? [best, lowest] : [lowest, best];
  return {
    name,
    icon: texts.icon,
    title: best.high ? texts.together : texts.opposite,
    detail: `${NAMES[of]} ${whenHigh.average.toFixed(1)} when ${by} is 4 or 5, ${whenLow.average.toFixed(1)} when it is lower.`,
  };
}

// The sessions that scored 4 or 5 on everything, and what sets them apart from
// the rest: a time of day, or their length.
function bestSits(rated) {
  const name = 'Your best sits';
  const complete = rated.filter((s) => IDS.every((id) => getScore(s, id)));
  if (complete.length < MIN_SCORED) return { name, detail: 'Needs a few more sits with all three scores.' };
  const isBest = (s) => IDS.every((id) => getScore(s, id) >= HIGH);
  const best = complete.filter(isBest);
  const rest = complete.filter((s) => !isBest(s));
  if (!best.length) return { name, detail: 'No sit has scored 4 or 5 on everything yet.' };

  const scored = `${best.length} of ${complete.length} sits scored 4 or 5 on everything`;
  const differ = (value, scale) => {
    const result = compareGroups([{ best: true, values: best.map(value) }, { best: false, values: rest.map(value) }], scale);
    return result?.clear ? result.best : null;
  };
  for (const [part, { when }] of Object.entries(DAY_PARTS)) {
    const inPart = best.filter((s) => dayPartOf(s) === part).length;
    if (inPart > best.length / 2 && differ((s) => Number(dayPartOf(s) === part), SHARES)?.best) {
      const count = inPart === best.length ? 'all of them' : `${inPart} of those ${best.length}`;
      return {
        name,
        icon: 'star-outline',
        title: `Your best sits are mostly ${when}`,
        detail: `${scored}, ${count} ${when}.`,
      };
    }
  }
  const longer = differ((s) => s.duration, MINUTES);
  if (longer) {
    return {
      name,
      icon: 'star-outline',
      title: `Your best sits are the ${longer.best ? 'longer' : 'shorter'} ones`,
      detail: `${scored}. They last ${averageOf(best)} min on average, the others ${averageOf(rest)}.`,
    };
  }
  return { name, detail: `${scored}. Nothing else sets them apart yet.` };
}

// How much each score moves from one rated session to the next.
function steadiness(rated) {
  const name = 'Steadiness';
  const result = compareGroups(
    IDS.map((id) => {
      const scores = rated.map((s) => getScore(s, id)).filter(Boolean);
      return { id, values: scores.slice(1).map((v, i) => Math.abs(v - scores[i])) };
    })
  );
  if (!result) return { name, detail: 'Needs a few more scored sits.' };
  if (!result.clear) return { name, detail: 'Your scores change about as much as each other from sit to sit.' };
  const { best, lowest } = result;
  return {
    name,
    icon: 'pulse',
    title: `${NAMES[best.id]} changes most from sit to sit`,
    detail: `By ${best.average.toFixed(1)} points on average. ${NAMES[lowest.id]} changes least, by ${lowest.average.toFixed(1)}.`,
  };
}

// --- All of them ---

// `clear` has the patterns to show, as { name, icon, title, detail }. `unclear`
// has the rest, as { name, detail }. `missing` is how many more rated sessions
// are needed before there is anything to say.
export function getPatterns(sessions, todayISO) {
  const rated = [...sessions]
    .sort((a, b) => a.timestamp - b.timestamp)
    .filter((s) => IDS.some((id) => getScore(s, id)));
  const missing = Math.max(MIN_SCORED - rated.length, 0);
  if (missing) return { missing, clear: [], unclear: [] };

  const all = [
    timeOfDay(rated),
    sessionLength(rated),
    link('Focus and metta', rated, 'focus', 'metta', {
      icon: 'heart-outline',
      together: 'Metta is easier when you’re focused',
      opposite: 'Metta is easier when focus is hard',
      same: 'Your metta is about the same whether or not you were focused.',
    }),
    bestSits(rated),
    trend(rated, todayISO),
    regularity(rated, sessions),
    dayOfWeek(rated),
    link('Body and focus', rated, 'body', 'focus', {
      icon: 'meditation',
      together: 'You’re more focused when you feel your body',
      opposite: 'You’re more focused when you feel your body less',
      same: 'Your focus is about the same whether you feel your body a lot or a little.',
    }),
    steadiness(rated),
  ];
  return { missing, clear: all.filter((p) => p.title), unclear: all.filter((p) => !p.title) };
}
