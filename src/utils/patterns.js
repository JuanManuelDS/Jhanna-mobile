// Finds patterns between the ratings and when, how long and how regularly the
// sessions were, and says them in one sentence each. Works offline, only reads
// sessions, and uses every rated one, whichever period the screen shows.

import { getStrings } from '../i18n';
import {
  DAY_PART_ICONS,
  addDays,
  averageOf,
  dayPartOf,
  mondayOf,
  parseISO,
} from './insights';
import { RATING_IDS as IDS, getScore } from './ratings';

export const MIN_SCORED = 5;
const MIN_GROUP = 3;
// Comparing only two or three weekdays would say little about the week.
const MIN_WEEKDAYS = 5;
const HIGH = 4;

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

// --- What counts as a pattern ---

// How many standard errors wide a difference must be, by the number of
// comparisons made. This is strict, because the eight statistics look at many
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

// --- Statistics that look at equanimity and awareness side by side ---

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

// "Equanimity 4.1 in the morning, 2.8 in the evening. Awareness 4.3 and 3.5."
function describe(clear) {
  const { format, ratings, patterns: t } = getStrings();
  const [first] = clear;
  return clear
    .map(({ id, average, restAverage, at, restAt, higher }) => {
      const [one, other] = [average, restAverage].map(format.score);
      const asFirst = at === first.at && restAt === first.restAt && higher === first.higher;
      return id !== first.id && asFirst
        ? t.averagesAgain(ratings[id].name, one, other)
        : t.averages(ratings[id].name, one, at, other, restAt);
    })
    .join(' ');
}

// `texts` has the statistic's name and the line for each verdict without a pattern:
// `same`, `unsure`, and `needs` when there was nothing to compare.
const withoutPattern = (texts, verdict) => ({
  name: texts.name,
  detail: texts[verdict ?? 'needs'],
});

function sideBySide(texts, { verdict, clear }, icon) {
  if (!clear.length) return withoutPattern(texts, verdict);
  const { id, group, higher } = clear[0];
  const { patterns } = getStrings();
  return {
    name: texts.name,
    icon: group.icon ?? icon,
    title: (higher ? patterns.higher : patterns.lower)[id](group.when),
    detail: describe(clear),
  };
}

function timeOfDay(rated) {
  const { dayParts, patterns } = getStrings();
  const t = patterns.timeOfDay;
  const parts = Object.entries(DAY_PART_ICONS).map(([part, icon]) => ({
    when: dayParts[part].when,
    at: dayParts[part].when,
    rest: t.rest,
    icon,
    test: (s) => dayPartOf(s) === part,
  }));
  return sideBySide(t, compareScores(rated, () => parts));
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
  const t = getStrings().patterns.length;
  const groupsOf = (own) => {
    const marks = lengthMarks(own.map((s) => s.duration));
    if (!marks.length) return [];
    const low = marks[0];
    const high = marks[marks.length - 1];
    return [
      {
        when: t.short.when,
        at: t.short.at(low),
        rest: t.short.rest(low),
        test: (s) => s.duration < low,
      },
      {
        when: t.middle.when(low, high - 1),
        at: t.middle.at(low, high - 1),
        rest: t.middle.rest,
        test: (s) => s.duration >= low && s.duration < high,
      },
      {
        when: t.long.when,
        at: t.long.at(high),
        rest: t.long.rest(high),
        test: (s) => s.duration >= high,
      },
    ];
  };
  return sideBySide(t, compareScores(rated, groupsOf), 'clock-outline');
}

// Any session the day before counts, rated or not. Only the first sit of a day is
// compared, because a second one doesn't come right after a day off. The first
// day of practice has no day before it, so it is in neither group.
function regularity(rated, sessions) {
  const t = getStrings().patterns.regularity;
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
    { ...t.satBefore, test: satBefore },
    { ...t.dayOff, test: (s) => !satBefore(s) },
  ];
  return sideBySide(t, compareScores(openers, () => groups), 'calendar-check-outline');
}

function dayOfWeek(rated) {
  const t = getStrings().patterns.dayOfWeek;
  const groups = Array.from({ length: 7 }, (_, day) => ({
    when: t.on(day),
    at: t.on(day),
    rest: t.rest,
    test: (s) => parseISO(s.date).getDay() === day,
  }));
  const results = compareScores(rated, () => groups, { minGroups: MIN_WEEKDAYS });
  return sideBySide(t, results, 'calendar-week');
}

// Compares the later half of the last weeks with the earlier one,
// starting from the first rated week.
function compareWeeks(rated, monday, { weeks: maxWeeks, scale }) {
  const t = getStrings().patterns.trend;
  const weekOf = (s) => Math.round((parseISO(monday) - parseISO(mondayOf(s.date))) / (7 * 86400000));
  const inWindow = rated.filter((s) => weekOf(s) < maxWeeks);
  const weeks = Math.max(...inWindow.map(weekOf), 0) + 1;
  const recentWeeks = Math.floor(weeks / 2);
  const at = recentWeeks === 1 ? t.thisWeek : t.lastWeeks(recentWeeks);
  const groups = [
    { recent: true, at, test: (s) => weekOf(s) < recentWeeks },
    { recent: false, at: t.before, test: (s) => weekOf(s) >= recentWeeks },
  ];
  return compareScores(inWindow, () => groups, { scale, looks: TREND_LOOKS.length });
}

function trend(rated, todayISO) {
  const t = getStrings().patterns.trend;
  const looks = TREND_LOOKS.map((look) => compareWeeks(rated, mondayOf(todayISO), look));
  // A recent change says more about now than a slow one.
  const found = looks.flatMap((look) => look.clear);
  const clear = IDS.map((id) => found.find((r) => r.id === id)).filter(Boolean);
  if (!clear.length) {
    const verdicts = looks.map((look) => look.verdict).filter(Boolean);
    const verdict = !verdicts.length ? null : verdicts.every((v) => v === 'same') ? 'same' : 'unsure';
    return withoutPattern(t, verdict);
  }
  const { id, group } = clear[0];
  return {
    name: t.name,
    icon: group.recent ? 'trending-up' : 'trending-down',
    title: (group.recent ? t.rising : t.falling)[id],
    detail: describe(clear),
  };
}

// --- Statistics between scores ---

// Does a high `by` go with a higher `of`?
function link(texts, rated, by, of, icon) {
  const both = rated.filter((s) => getScore(s, by) && getScore(s, of));
  const values = (test) => both.filter((s) => test(getScore(s, by))).map((s) => getScore(s, of));
  const result = compareGroups([
    { high: true, values: values((v) => v >= HIGH) },
    { high: false, values: values((v) => v < HIGH) },
  ]);
  if (result?.verdict !== 'clear') return withoutPattern(texts, result?.verdict);
  const together = result.group.high;
  const averages = [result.average, result.restAverage].map(getStrings().format.score);
  const [whenHigh, whenLow] = together ? averages : averages.reverse();
  return {
    name: texts.name,
    icon,
    title: together ? texts.together : texts.opposite,
    detail: texts.detail(whenHigh, whenLow),
  };
}

// The sessions that scored 4 or 5 on everything, and what sets them apart from
// the rest: a time of day, or their length.
function bestSits(rated) {
  const { dayParts, patterns } = getStrings();
  const t = patterns.best;
  const { name } = t;
  const complete = rated.filter((s) => IDS.every((id) => getScore(s, id)));
  if (complete.length < MIN_SCORED) return { name, detail: t.needs };
  const isBest = (s) => IDS.every((id) => getScore(s, id) >= HIGH);
  const best = complete.filter(isBest);
  const rest = complete.filter((s) => !isBest(s));
  if (!best.length) return { name, detail: t.none };

  const differ = (value, scale) => {
    const groups = [
      { best: true, values: best.map(value) },
      { best: false, values: rest.map(value) },
    ];
    const result = compareGroups(groups, { scale });
    return result?.verdict === 'clear' ? result.group : null;
  };
  for (const part of Object.keys(DAY_PART_ICONS)) {
    const inPart = best.filter((s) => dayPartOf(s) === part).length;
    if (inPart > best.length / 2 && differ((s) => Number(dayPartOf(s) === part), SHARES)?.best) {
      const { when } = dayParts[part];
      return {
        name,
        icon: 'star-outline',
        title: t.mostly(when),
        detail: t.mostlyDetail(best.length, complete.length, inPart, when),
      };
    }
  }
  const longer = differ((s) => s.duration, MINUTES);
  if (longer) {
    return {
      name,
      icon: 'star-outline',
      title: longer.best ? t.longer : t.shorter,
      detail: t.lengthDetail(best.length, complete.length, averageOf(best), averageOf(rest)),
    };
  }
  return { name, detail: t.nothing(best.length, complete.length) };
}

// How much each score moves from one rated session to the next.
function steadiness(rated) {
  const { format, patterns } = getStrings();
  const t = patterns.steadiness;
  const result = compareGroups(
    IDS.map((id) => {
      const scores = rated.map((s) => getScore(s, id)).filter(Boolean);
      return { id, values: scores.slice(1).map((v, i) => Math.abs(v - scores[i])) };
    })
  );
  if (result?.verdict !== 'clear') return withoutPattern(t, result?.verdict);
  // With two scores, the one that stands apart is always the one that moves more.
  const { group, average, restAverage } = result;
  return {
    name: t.name,
    icon: 'pulse',
    title: t.changesMost[group.id],
    detail: t.detail(format.score(average), format.score(restAverage)),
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

  const t = getStrings().patterns;
  const all = [
    timeOfDay(rated),
    sessionLength(rated),
    link(t.awarenessAndEquanimity, rated, 'awareness', 'equanimity', 'meditation'),
    bestSits(rated),
    trend(rated, todayISO),
    regularity(rated, sessions),
    dayOfWeek(rated),
    steadiness(rated),
  ];
  return { missing, clear: all.filter((p) => p.title), unclear: all.filter((p) => !p.title) };
}
