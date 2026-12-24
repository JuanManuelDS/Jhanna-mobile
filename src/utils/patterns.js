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
const HIGH = 4;

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const IDS = RATING_QUESTIONS.map(({ id }) => id);
const NAMES = Object.fromEntries(RATING_QUESTIONS.map(({ id, name }) => [id, name]));

// --- What counts as a pattern ---

// How many standard errors wide a difference must be, by the number of
// comparisons made. This is strict, because the nine statistics look at many
// things at once, and chance would often look like a pattern.
const MIN_ERRORS = { 1: 2.65, 2: 2.85, 3: 3, 4: 3.1, 5: 3.15, 6: 3.2, 7: 3.25 };
// The standard errors added to a difference to get the most it could really be.
const MARGIN_ERRORS = 1.65;

// `gap` is the smallest difference worth naming, and `same` what the difference
// must surely be under to call the groups about the same. A few equal scores in
// a row don't mean that scores never vary, so the spread is never taken to be
// smaller than `spread`.
const SCORES = { gap: 0.5, same: 0.75, spread: 0.5 };
const SHARES = { gap: 0.3, same: 0.3, spread: 0.3 };
const MINUTES = { gap: 5, same: 5, spread: 5 };

// The trend looks for a recent change and for a slow one. In a slow one the two
// halves differ by only half of the whole change, so `same` is stricter there.
const TREND_LOOKS = [
  { weeks: 8, scale: SCORES },
  { weeks: 26, scale: { ...SCORES, same: 0.5 } },
];

// Looks for the one group of { values, ...anything } that differs from all the
// others together. Returns null when there are not `minGroups` groups with
// enough sessions, and otherwise a verdict:
// - 'clear': `group` averages `average`, and the others `restAverage`. `rest` is
//   the other group when there is only one, and `higher` says which way it goes
// - 'same': the groups are close, with enough sessions to be sure of it
// - 'unsure': it can't be told yet
export function compareGroups(groups, { scale = SCORES, minGroups = 2, looks = 1 } = {}) {
  const filled = groups
    .filter((g) => g.values.length)
    .map((g) => ({ ...g, average: mean(g.values) }));
  const kept = filled
    .filter((g) => g.values.length >= MIN_GROUP)
    .sort((a, b) => b.average - a.average);
  if (kept.length < minGroups) return null;

  const squares = filled.flatMap((g) => g.values.map((v) => (v - g.average) ** 2));
  const freedom = squares.length - filled.length;
  const variance = Math.max(squares.reduce((a, b) => a + b, 0) / freedom, scale.spread ** 2);
  const errorOf = (n, m) => Math.sqrt(variance * (1 / n + 1 / m));

  // Only the highest and the lowest group can be the one that stands apart.
  // With two groups both say the same, and the highest is named.
  let odd = null;
  for (const group of [kept[0], kept[kept.length - 1]]) {
    const others = filled.filter((g) => g !== group);
    const values = others.flatMap((g) => g.values);
    const restAverage = mean(values);
    const difference = Math.abs(group.average - restAverage);
    const errors = difference / errorOf(group.values.length, values.length);
    if (!odd || errors > odd.errors + 1e-9) {
      odd = {
        group,
        average: group.average,
        rest: others.length === 1 ? others[0] : null,
        restAverage,
        higher: group === kept[0],
        difference,
        errors,
      };
    }
  }
  const comparisons = (filled.length === 2 ? 1 : kept.length) * looks;
  // With few sessions the spread itself is uncertain, so ask for more.
  const needed = MIN_ERRORS[Math.min(comparisons, 7)] * (1 + 1.5 / freedom);
  if (odd.difference >= scale.gap - 1e-9 && odd.errors >= needed) return { verdict: 'clear', ...odd };

  const [n, m] = kept.map((g) => g.values.length).sort((a, b) => a - b);
  const range = kept[0].average - kept[kept.length - 1].average;
  const close = range < scale.gap && range + MARGIN_ERRORS * errorOf(n, m) < scale.same;
  return { verdict: close ? 'same' : 'unsure' };
}

// --- Statistics that look at focus, body and metta side by side ---

const HIGHER = {
  focus: (when) => `You’re more focused ${when}`,
  body: (when) => `You feel your body more ${when}`,
  metta: (when) => `Metta is easier ${when}`,
};
const LOWER = {
  focus: (when) => `You’re less focused ${when}`,
  body: (when) => `You feel your body less ${when}`,
  metta: (when) => `Metta is harder ${when}`,
};

// `groupsOf(rated)` splits the sessions into { when, at, rest, test }: `when`
// ends the title, and `at` and `rest` follow the averages of the group and of
// all the others. Without `rest`, or with only one other group, that one's `at`
// is used.
function compareScores(rated, groupsOf, options) {
  const results = IDS.map((id) => {
    const own = rated.filter((s) => getScore(s, id));
    const groups = groupsOf(own).map((g) => ({
      ...g,
      values: own.filter(g.test).map((s) => getScore(s, id)),
    }));
    const result = compareGroups(groups, options);
    if (result?.verdict !== 'clear') return result && { id, ...result };
    const restAt = result.rest ? result.rest.at : result.group.rest;
    return { id, ...result, at: result.group.at, restAt };
  }).filter(Boolean);
  return {
    // Only the same when that is sure for every score.
    verdict: !results.length ? null : results.every((r) => r.verdict === 'same') ? 'same' : 'unsure',
    clear: results.filter((r) => r.verdict === 'clear'),
  };
}

// "Focus 4.1 in the morning, 2.8 in the evening. Metta 4.3 and 3.5."
function describe(clear) {
  const [first] = clear;
  return clear
    .map(({ id, average, restAverage, at, restAt, higher }) => {
      const [one, other] = [average, restAverage].map((v) => v.toFixed(1));
      const asFirst = at === first.at && restAt === first.restAt && higher === first.higher;
      return id !== first.id && asFirst
        ? `${NAMES[id]} ${one} and ${other}.`
        : `${NAMES[id]} ${one} ${at}, ${other} ${restAt}.`;
    })
    .join(' ');
}

// `texts` has the line for each verdict without a pattern: `same`, `unsure`, and
// `needs` when there was nothing to compare.
const withoutPattern = (name, verdict, texts) => ({ name, detail: texts[verdict ?? 'needs'] });

function sideBySide(name, { verdict, clear }, texts) {
  if (!clear.length) return withoutPattern(name, verdict, texts);
  const { id, group, higher } = clear[0];
  return {
    name,
    icon: group.icon ?? texts.icon,
    title: (higher ? HIGHER : LOWER)[id](group.when),
    detail: describe(clear),
  };
}

function timeOfDay(rated) {
  const parts = Object.entries(DAY_PARTS).map(([part, { when, icon }]) => ({
    when,
    at: when,
    rest: 'at other times',
    icon,
    test: (s) => dayPartOf(s) === part,
  }));
  return sideBySide('Time of day', compareScores(rated, () => parts), {
    same: 'Your scores are about the same at every time of day.',
    unsure: 'Can’t tell yet whether the time of day matters.',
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
      {
        when: 'in shorter sits',
        at: `under ${low} min`,
        rest: `from ${low} min on`,
        test: (s) => s.duration < low,
      },
      {
        when: `in sits of ${low} to ${high - 1} min`,
        at: `from ${low} to ${high - 1} min`,
        rest: 'in other sits',
        test: (s) => s.duration >= low && s.duration < high,
      },
      {
        when: 'in longer sits',
        at: `from ${high} min on`,
        rest: `under ${high} min`,
        test: (s) => s.duration >= high,
      },
    ];
  };
  return sideBySide('Session length', compareScores(rated, groupsOf), {
    icon: 'clock-outline',
    same: 'Your scores are about the same in shorter and longer sits.',
    unsure: 'Can’t tell yet whether the length matters.',
    needs: 'Needs a few more scored sits of different lengths.',
  });
}

// Any session the day before counts, rated or not. Only the first sit of a day is
// compared, because a second one doesn't come right after a day off. The first
// day of practice has no day before it, so it is in neither group.
function regularity(rated, sessions) {
  const practised = new Set(sessions.map((s) => s.date));
  const firstDate = [...practised].sort()[0];
  const firstSits = new Map();
  for (const s of sessions) {
    const first = firstSits.get(s.date);
    if (!first || s.timestamp < first.timestamp) firstSits.set(s.date, s);
  }
  const openers = rated.filter((s) => firstSits.get(s.date) === s && s.date !== firstDate);
  const satBefore = (s) => practised.has(addDays(s.date, -1));
  const groups = [
    { when: 'when you sat the day before', at: 'after sitting the day before', test: satBefore },
    { when: 'after a day off', at: 'after a day off', test: (s) => !satBefore(s) },
  ];
  return sideBySide('Regularity', compareScores(openers, () => groups), {
    icon: 'calendar-check-outline',
    same: 'Your scores are about the same whether or not you sat the day before.',
    unsure: 'Can’t tell yet whether a day off matters.',
    needs: 'Needs a few scored sits after a day off, and a few without one.',
  });
}

function dayOfWeek(rated) {
  const groups = WEEKDAYS.map((name, day) => ({
    when: `on ${name}s`,
    at: `on ${name}s`,
    rest: 'on other days',
    test: (s) => parseISO(s.date).getDay() === day,
  }));
  return sideBySide('Day of the week', compareScores(rated, () => groups, { minGroups: MIN_WEEKDAYS }), {
    icon: 'calendar-week',
    same: 'Your scores are about the same on every day.',
    unsure: 'Can’t tell yet whether the day matters.',
    needs: 'Needs a few weeks of scored sits.',
  });
}

const RISING = { focus: 'Your focus is rising', body: 'You feel your body more lately', metta: 'Metta is getting easier' };
const FALLING = { focus: 'Your focus is lower lately', body: 'You feel your body less lately', metta: 'Metta is harder lately' };

// Compares the later half of the last weeks with the earlier one,
// starting from the first rated week.
function compareWeeks(rated, monday, { weeks: maxWeeks, scale }) {
  const weekOf = (s) => Math.round((parseISO(monday) - parseISO(mondayOf(s.date))) / (7 * 86400000));
  const inWindow = rated.filter((s) => weekOf(s) < maxWeeks);
  const weeks = Math.max(...inWindow.map(weekOf), 0) + 1;
  const recentWeeks = Math.floor(weeks / 2);
  const at = recentWeeks === 1 ? 'this week' : `in the last ${recentWeeks} weeks`;
  const groups = [
    { recent: true, at, test: (s) => weekOf(s) < recentWeeks },
    { recent: false, at: 'before', test: (s) => weekOf(s) >= recentWeeks },
  ];
  return compareScores(inWindow, () => groups, { scale, looks: TREND_LOOKS.length });
}

function trend(rated, todayISO) {
  const name = 'Trend';
  const looks = TREND_LOOKS.map((look) => compareWeeks(rated, mondayOf(todayISO), look));
  // A recent change says more about now than a slow one.
  const found = looks.flatMap((look) => look.clear);
  const clear = IDS.map((id) => found.find((r) => r.id === id)).filter(Boolean);
  if (!clear.length) {
    const verdicts = looks.map((look) => look.verdict).filter(Boolean);
    const verdict = !verdicts.length ? null : verdicts.every((v) => v === 'same') ? 'same' : 'unsure';
    return withoutPattern(name, verdict, {
      same: 'Your scores have been steady over the last weeks.',
      unsure: 'Can’t tell yet whether your scores are changing.',
      needs: 'Needs a few scored sits in two different weeks.',
    });
  }
  const { id, group } = clear[0];
  return {
    name,
    icon: group.recent ? 'trending-up' : 'trending-down',
    title: (group.recent ? RISING : FALLING)[id],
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
  if (result?.verdict !== 'clear') {
    return withoutPattern(name, result?.verdict, {
      ...texts,
      unsure: `Can’t tell yet whether ${by} and ${of} go together.`,
      needs: `Needs a few scored sits with a high ${by} and a few with a low one.`,
    });
  }
  const together = result.group.high;
  const averages = [result.average, result.restAverage].map((v) => v.toFixed(1));
  const [whenHigh, whenLow] = together ? averages : averages.reverse();
  return {
    name,
    icon: texts.icon,
    title: together ? texts.together : texts.opposite,
    detail: `${NAMES[of]} ${whenHigh} when ${by} is 4 or 5, ${whenLow} when it is lower.`,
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
    const groups = [
      { best: true, values: best.map(value) },
      { best: false, values: rest.map(value) },
    ];
    const result = compareGroups(groups, { scale });
    return result?.verdict === 'clear' ? result.group : null;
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
  return { name, detail: `${scored}. Nothing clear sets them apart yet.` };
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
  if (result?.verdict !== 'clear') {
    return withoutPattern(name, result?.verdict, {
      same: 'Your scores change about as much as each other from sit to sit.',
      unsure: 'Can’t tell yet whether one score changes more than the others.',
      needs: 'Needs a few more scored sits.',
    });
  }
  const { group, average, restAverage, higher } = result;
  return {
    name,
    icon: 'pulse',
    title: higher
      ? `${NAMES[group.id]} changes most from sit to sit`
      : `${NAMES[group.id]} is your steadiest score`,
    detail: `It moves ${average.toFixed(1)} points on average from one sit to the next, the others ${restAverage.toFixed(1)}.`,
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
