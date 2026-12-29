// Writes what the check-in copies: fixed instructions for the AI, what the app counted,
// every sit, the user's reflection and a summary of the earlier check-ins.

import { getStrings } from '../i18n';
import {
  REFLECTION_IDS,
  averageScore,
  closedCheckIns,
  countPeriod,
  countWords,
  coveredBy,
} from './checkIns';
import { formatDay, sessionStart } from './insights';
import { RATING_IDS, getScore } from './ratings';
import { isLogged, sitPartOf } from './sitLog';

const EARLIER_SHOWN = 6;

const oneLine = (text) => text.trim().replace(/\s+/g, ' ');
const lower = (text) => text[0].toLowerCase() + text.slice(1);
const bullets = (lines) => lines.map((line) => `- ${line}`);

function averages(sessions) {
  const t = getStrings();
  return RATING_IDS.map((id) => [id, averageScore(sessions, id)])
    .filter(([, score]) => score !== null)
    .map(([id, score]) => t.checkInText.average(t.ratings[id].name, t.format.score(score)));
}

function planLine({ morning, evening, group }) {
  return getStrings().checkInText.plan(morning, evening, group);
}

function rhythm(counted) {
  const t = getStrings().checkInText;
  return [
    ...counted.parts.map((p) => t.satOn(t.parts[p.part], p.sat, p.days, p.minutes)),
    t.groups(counted.groups),
  ];
}

// "Mind before. Mornings: sleepy 5, calm 2. Evenings: agitated 6."
function wordCounts(sessions, field, words) {
  const t = getStrings().checkInText;
  const parts = ['morning', 'evening'].map((part) => {
    const own = sessions.filter((s) => sitPartOf(s) === part);
    const counts = countWords(own, (s) => s.log?.[field] ?? []);
    if (!counts.length) return null;
    return `${t.parts[part]}: ${counts.map(({ id, count }) => `${lower(words[id])} ${count}`).join(', ')}.`;
  });
  const found = parts.filter(Boolean);
  return found.length ? [`${t.labels[field]}. ${found.join(' ')}`] : [];
}

function overview(plan, sessions, counted) {
  const { checkInText: t, log } = getStrings();
  const total = sessions.length;
  const scores = averages(sessions);
  return [
    planLine(plan),
    ...rhythm(counted),
    ...(counted.logged < total ? [t.notLogged(total - counted.logged, total)] : []),
    ...(scores.length ? [`${scores.join('. ')}.`] : []),
    ...wordCounts(sessions, 'before', log.mind.words),
    ...wordCounts(sessions, 'after', log.mind.words),
    ...wordCounts(sessions, 'context', log.context.words),
  ];
}

const minutesOf = (sessions) => sessions.reduce((sum, s) => sum + s.duration, 0);

function weekLine({ from, to, sessions }) {
  const { checkInText: t, format, log } = getStrings();
  const main = countPeriod(sessions, from, to)
    .difficulties.slice(0, 3)
    .map(({ id, count }) => `${lower(log.difficulties.words[id])} ${count}`);
  const parts = [
    t.week(formatDay(from), formatDay(to), sessions.length, format.mins(minutesOf(sessions))),
    ...averages(sessions),
    ...(main.length ? [`${t.labels.difficulties}: ${main.join(', ')}`] : []),
  ];
  return `${parts.join('. ')}.`;
}

function difficultyLine({ id, count, main, mornings, responses }) {
  const { checkInText: t, format, log } = getStrings();
  const line = t.difficulty(log.difficulties.words[id], count, main, mornings);
  if (!responses.length) return line;
  const did = responses.map((r) =>
    t.response(
      lower(log.responses.words[r.id]),
      r.count,
      r.equanimity === null ? null : format.score(r.equanimity)
    )
  );
  return `${line} ${t.responses} ${did.join(', ')}.`;
}

function sitLine(session) {
  const { checkInText: t, format, log, ratings, sit } = getStrings();
  const start = sessionStart(session);
  const { before, difficulties, after, context, note } = session.log ?? {};
  const list = (ids, words) => ids.map((id) => lower(words[id])).join(', ');
  const when = [
    format.weekdayDay(start),
    format.time(start),
    t.sitParts[sitPartOf(session)],
    `${session.duration} min`,
    ...(session.group ? [sit.group] : []),
  ].join(', ');
  const met = difficulties?.map(({ id, did }) => {
    const name = lower(log.difficulties.words[id]);
    return did ? `${name} (${lower(log.responses.words[did])})` : name;
  });
  const scores = RATING_IDS.filter((id) => getScore(session, id)).map(
    (id) => `${ratings[id].name} ${getScore(session, id)}`
  );
  const parts = [
    when,
    before && `${t.labels.before}: ${list(before, log.mind.words)}`,
    met && `${t.labels.difficulties}: ${met.join(', ')}`,
    scores.length > 0 && scores.join(', '),
    after && `${t.labels.after}: ${list(after, log.mind.words)}`,
    context && `${t.labels.context}: ${list(context, log.context.words)}`,
    note && `${t.labels.note}: "${oneLine(note)}"`,
    !isLogged(session) && t.noLog,
  ];
  return parts.filter(Boolean).join('. ');
}

function reflectionLines(reflection) {
  const { questions } = getStrings().checkIn;
  return REFLECTION_IDS.filter((id) => reflection?.[id]?.trim()).map(
    (id) => `${questions[id]} ${oneLine(reflection[id])}`
  );
}

function earlierLines(checkIn, checkIns, sessions) {
  const { checkInText: t, log } = getStrings();
  const { from, to, sessions: covered } = coveredBy(checkIn, checkIns, sessions);
  const counted = countPeriod(covered, from, to);
  const scores = averages(covered);
  const main = counted.difficulties
    .slice(0, 3)
    .map(({ id, count }) => `${lower(log.difficulties.words[id])} ${count}`);
  return [
    `${formatDay(from)} – ${formatDay(to)}`,
    ...bullets([
      ...(checkIn.plan ? [planLine(checkIn.plan)] : []),
      ...rhythm(counted),
      ...(scores.length ? [`${scores.join('. ')}.`] : []),
      ...(main.length ? [`${t.labels.difficulties}: ${main.join(', ')}.`] : []),
      ...reflectionLines(checkIn.reflection),
      ...(checkIn.step ? [`${t.nextStep}: ${t.steps[checkIn.step]}.`] : []),
    ]),
  ];
}

// `period` comes from getCheckIn, and `reflection` is what is on the screen now.
export function checkInText({ period, plan, reflection, checkIns, sessions, todayISO }) {
  const t = getStrings().checkInText;
  const counted = countPeriod(period.sessions, period.from, todayISO);
  const reflections = reflectionLines(reflection);
  const earlier = closedCheckIns(checkIns).slice(-EARLIER_SHOWN).reverse();

  const sections = [
    t.instructions,
    [
      t.period(formatDay(period.from), formatDay(todayISO)),
      ...bullets(overview(plan, period.sessions, counted)),
      ...(period.sessions.length ? [] : [t.noSits]),
    ],
    period.sessions.length > 0 && [t.weeks, ...bullets(counted.weeks.map(weekLine))],
    counted.difficulties.length > 0 && [
      t.difficulties,
      ...bullets(counted.difficulties.map(difficultyLine)),
    ],
    period.sessions.length > 0 && [t.sits, ...bullets(period.sessions.map(sitLine))],
    period.late.length > 0 && [t.late, ...bullets(period.late.map(sitLine))],
    reflections.length > 0 && [t.reflection, ...bullets(reflections)],
    ...earlier.map((c, i) => [...(i ? [] : [t.earlier]), ...earlierLines(c, checkIns, sessions)]),
  ];
  return sections
    .filter(Boolean)
    .map((lines) => lines.join('\n'))
    .join('\n\n');
}
