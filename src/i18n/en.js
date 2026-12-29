// Every text of the app in English. `es.js` has the same keys.
//
// Texts with numbers or names in them are functions that return whole sentences,
// because the parts don't come in the same order, or agree, in both languages.

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const short = (name) => name.slice(0, 3);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const days = (n) => plural(n, 'day');

function mins(total) {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default {
  common: {
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    back: 'Back',
    close: 'Close',
    done: 'Done',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
  },

  format: {
    // Sunday first, as in Date.getDay().
    weekdaysShort: WEEKDAYS.map(short),
    weekday: (day) => WEEKDAYS[day],
    // As a title, on its own.
    month: (month) => MONTHS[month],
    monthYear: (month, year) => `${MONTHS[month]} ${year}`,
    day: (date) => `${short(MONTHS[date.getMonth()])} ${date.getDate()}`,
    weekdayDay: (date) =>
      `${short(WEEKDAYS[date.getDay()])}, ${short(MONTHS[date.getMonth()])} ${date.getDate()}`,
    longDay: (date) => `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`,
    time: (date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    is24Hour: false,
    // For the iOS time picker, which takes its hours and words from it.
    locale: 'en-US',
    mins,
    days,
    score: (value) => value.toFixed(1),
  },

  language: {
    title: 'Language',
    choose: 'Choose your language',
    chooseInOther: 'Elige tu idioma',
    continue: 'Continue',
    later: 'You can change it later from the home screen.',
    note: null,
  },

  splash: { tagline: 'Meditation Timer' },

  download: {
    title: 'Preparing your meditations…',
    once: 'This only happens once.',
    progress: (done, total) => `${done} of ${total}`,
    retry: 'Retry',
    errors: {
      check: "Couldn't check your meditations",
      all: "Couldn't download your meditations",
      some: "Couldn't download some meditations",
    },
  },

  home: {
    greeting: (hour) => {
      if (hour < 12) return 'Good morning,';
      if (hour < 17) return 'Good afternoon,';
      return 'Good evening,';
    },
    still: 'be still.',
    tagline: 'Your practice awaits',
    dayStreak: () => 'day streak',
    statistics: 'Statistics',
    timers: 'Your timers',
    new: 'New',
    newTimer: 'New timer',
    firstTimer: 'Save your first timer',
    firstTimerHint: 'Give a time you use often a name',
    custom: 'Custom',
    customHint: 'Set a time once',
    guided: 'Guided',
    guidedHint: 'Audio meditations',
    editTimer: (name) => `Edit ${name}`,
    begin: (minutes) => `Begin ${minutes} min`,
    beginTimer: (name, minutes) => `Begin ${name}, ${minutes} min`,
    addPast: 'Add a past meditation',
  },

  timer: {
    titles: { custom: 'Custom timer', new: 'New timer', edit: 'Edit timer' },
    name: 'Timer name',
    namePlaceholder: 'Name, such as Morning',
    preparation: 'Preparation',
    preparationHint: 'Settle into stillness',
    meditation: 'Meditation',
    meditationHint: 'Jhanna practice',
    sec: 'sec',
    startBell: 'Beginning bell',
    endBell: 'Finishing bell',
    saveAs: 'Save as timer',
    beginOnce: 'Begin once',
    deleteTitle: (name) => `Delete "${name}"?`,
    deleteText: 'Your past sessions are kept.',
    decrease: (label) => `Decrease ${label}`,
    increase: (label) => `Increase ${label}`,
    edit: (label) => `Edit ${label}`,
  },

  // The keys are the names stored on the phone.
  bells: {
    Aguda: 'Sharp',
    Grave: 'Deep',
    Larga: 'Long',
    Media: 'Medium',
    Suave: 'Soft',
    None: 'None',
  },

  guided: {
    title: 'Guided meditations',
    begin: 'Begin Session',
    shortInstructions: 'Short Instructions',
    longInstructions: 'Long Instructions',
    chanting: (day) => `Day ${day} Chantings`,
    prepMinutes: (n) => `${n} min prep`,
    prepSeconds: (n) => `${n}s prep`,
    errorTitle: 'Audio unavailable',
    errorText: 'Could not read the meditation audio duration. Please try again.',
  },

  session: {
    preparation: 'Preparation',
    meditation: 'Meditation',
    remaining: 'REMAINING',
    paused: 'paused',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    endTitle: 'End Session?',
    endText: 'Your progress for this session will be saved.',
    save: 'Save Session',
    saveWithExtra: 'Save with extra time',
    saveWithoutExtra: 'Save without extra time',
    discard: 'Discard Session',
    continue: 'Continue',
    discardTitle: 'Discard session?',
    discardText: "This session won't be saved. This can't be undone.",
    discardConfirm: 'Discard',
    discardCancel: 'Keep it',
  },

  saveAlert: {
    title: 'Session not saved',
    text: "Your phone couldn't save this session. Free up some storage and try again before closing the app.",
    continue: 'Continue',
    retry: 'Try again',
  },

  complete: {
    title: 'Session Complete',
    addedTitle: 'Meditation added',
    text: 'Well done. Take this calm with you.',
    duration: 'Duration',
    streak: 'Streak',
    viewStatistics: 'View Statistics',
  },

  ratings: {
    equanimity: { name: 'Equanimity', question: 'How equanimous were you with what came up?', low: 'Barely', high: 'Very' },
    awareness: { name: 'Awareness', question: 'How steady was your awareness?', low: 'Barely', high: 'Very' },
    focus: { name: 'Focus', question: 'How easy was it to stay focused?', low: 'Hard', high: 'Easy' },
    body: { name: 'Body', question: 'How clearly did you feel your body?', low: 'Barely', high: 'Clearly' },
    metta: { name: 'Metta', question: 'How easy was the metta?', low: 'Hard', high: 'Easy' },
    outOfFive: (score) => `${score} of 5`,
  },

  // What is logged after a sit. The keys of the words are stored on the phone.
  log: {
    title: 'How was this sit?',
    optional: 'All optional. It saves as you tap.',
    upToThree: 'Up to 3, the main one first',
    anyThatApply: 'Any that apply',
    ranked: (word, position) => `${word}, number ${position}`,
    notSaved: "Your phone couldn't save this. Free up some storage, then tap here to try again.",
    difficulties: {
      question: 'What was difficult?',
      words: {
        wandering: 'Wandering',
        restlessness: 'Restlessness',
        sleepiness: 'Sleepiness',
        pain: 'Pain',
        craving: 'Craving',
        aversion: 'Aversion',
        doubt: 'Doubt',
        none: 'None',
      },
    },
    responses: {
      question: (difficulty) => `${difficulty}: what did you do?`,
      words: {
        vipassana: 'Stayed with Vipassana',
        anapana: 'Switched to Anapana',
        harderBreath: 'Breathed slightly harder',
        posture: 'Opened my eyes or changed posture',
        carriedAway: 'Got carried away',
      },
    },
    mind: {
      before: 'Your mind before',
      after: 'Your mind after',
      words: {
        calm: 'Calm',
        agitated: 'Agitated',
        dull: 'Dull',
        sleepy: 'Sleepy',
        heavy: 'Heavy with emotion',
        balanced: 'Balanced',
      },
    },
    context: {
      question: 'Your day',
      words: {
        sleptWell: 'Slept well',
        sleptBadly: 'Slept badly',
        shortNight: 'Short night',
        wokeRested: 'Woke up rested',
        workedALot: 'Worked a lot',
        trainedHard: 'Trained hard',
        stressfulDay: 'Stressful day',
        conflict: 'Conflict with someone',
        restfulDay: 'Restful day',
        unwell: 'Unwell',
        ateRecently: 'Ate recently',
      },
    },
    note: 'Note',
    notePlaceholder: 'Anything else worth remembering',
  },

  sit: {
    group: 'group sitting', // in the text of the check-in
    details: ({ day, time, minutes }) => `${day}, ${time}, ${minutes} min`,
    detailsByHand: ({ day, time, minutes }) => `${day}, ${time}, ${minutes} min, added by hand`,
    detailsGroup: ({ day, time, minutes }) => `${day}, ${time}, ${minutes} min, group sitting`,
    edit: 'Edit time and length',
  },

  plan: {
    title: 'My sitting plan',
    summary: (morning, evening, group) =>
      `Morning ${morning} min, evening ${evening} min, ${plural(group, 'group sitting')} a week`,
    note: 'Only used to compare in your check-in. It doesn’t change your timers.',
    morning: 'Morning',
    evening: 'Evening',
    group: 'Group sittings',
    minutes: 'min',
    aWeek: 'a week',
    less: (label) => `${label}, less`,
    more: (label) => `${label}, more`,
    timerTitle: (name, minutes) => `Set "${name}" to ${minutes} min too?`,
    timerText: (before, now) => `Your evening sit goes from ${before} to ${now} min.`,
    timerKeep: 'Leave it',
    timerUpdate: 'Update timer',
  },

  checkIn: {
    title: 'Check-in',
    notYet: 'The first one comes two weeks after your first logged sit.',
    next: (day) => `The next one is on ${day}`,
    ready: 'Your two-week check-in is ready',
    dueLabel: 'Check-in ready',
    period: (from, to) => `From ${from} to ${to}`,
    sits: (n, logged) => `${plural(n, 'sit')}, ${logged} logged`,
    reflect: '1. Reflect',
    reflectHint: 'A few words are enough. Leave out any you like.',
    questions: {
      balance: 'In daily life, how quickly did you notice negativity and regain your balance?',
      kindness: 'Were you kinder and more helpful to others?',
      sila: 'How was your sila?',
    },
    copy: '2. Copy it for the AI',
    copyHint: 'It has the instructions, your sits with their notes, and your reflection. Paste it into the same chat each time.',
    copyButton: 'Copy check-in',
    copied: 'Copied. Paste it into your AI chat.',
    copyFailed: "It couldn't be copied. Please try again.",
    step: '3. Choose your next step',
    stepHint: 'After reading the answer, choose your evening sit for the next two weeks. This closes the check-in.',
    stepLocked: 'Copy the check-in first.',
    steps: {
      add: (minutes) => `Add a minute: ${minutes} min`,
      stay: (minutes) => `Stay at ${minutes} min`,
      back: (minutes) => `Go back to ${minutes} min`,
    },
    finish: 'Close the check-in',
  },

  // What the check-in copies. The AI reads it, and so can the user.
  checkInText: {
    instructions: [
      'You help me notice patterns in my Vipassana practice, in the tradition of S.N. Goenka. You are a mirror, not a teacher.',
      '',
      'Stay within these limits:',
      '- Base any practice advice only on the texts I gave you: the 10-day discourses, "For the Benefit of Many", and the guidelines for practice (https://www.sela.dhamma.org/guidelines-for-practice). Name the source every time. If you can’t open them, or they don’t cover something, say so and suggest asking an assistant teacher.',
      '- Never bring in other techniques, judge attainments, or treat calm or pleasant sits as progress. Look at equanimity, awareness and daily life.',
      '- When my mind was often agitated or dull, ask whether I used Anapana, or suggest it.',
      '- Difficulties are in order of importance, the main one first. The app did the counting, so use its numbers. Don’t claim a pattern from only a few sits, and say so when there are too few.',
      '- Compare me only with my own sitting plan. Never push me to sit longer or say that a sit is too short.',
      '- If my notes show serious distress, don’t analyse it. Encourage me to contact a teacher and a health professional.',
      '',
      'Write to me warmly, like a friend, in short plain paragraphs. Keep the numbers in the background. Cover this, in about 300 words:',
      '1. How this period went, with the context of my days.',
      '2. What kept coming up, and what seemed to help. The log says what I did, not whether it worked, so ask me when you are not sure.',
      '3. If I sat clearly less than planned, mention it kindly and ask what got in the way. Otherwise leave it out.',
      '4. My next step for the evening sit: add a minute, stay, or go back one.',
      '5. A short phrase from the texts that may help me now, with its source.',
      '6. One question to reflect on.',
      '',
      'If this chat has earlier check-ins, follow up on them instead of repeating them.',
    ],
    period: (from, to) => `MY PRACTICE, ${from} to ${to}`,
    noSits: 'No sits recorded.',
    plan: (morning, evening, group) =>
      `My sitting plan: ${morning} min in the morning, ${evening} min in the evening, ${plural(group, 'group sitting')} a week.`,
    parts: { morning: 'Mornings', evening: 'Evenings' },
    satOn: (part, sat, total, minutes) =>
      `${part}: I sat on ${sat} of ${days(total)}${sat ? `, ${minutes} min on average` : ''}.`,
    groups: (n) => `Group sittings: ${n}.`,
    notLogged: (n, total) => `${n} of ${plural(total, 'sit')} ${n === 1 ? 'has' : 'have'} no log.`,
    average: (name, score) => `${name} ${score} on average`,
    weeks: 'WEEK BY WEEK',
    week: (from, to, n, time) => `${from} to ${to}: ${plural(n, 'sit')}, ${time}`,
    difficulties: 'DIFFICULTIES',
    difficulty: (name, n, main, mornings) =>
      `${name}: ${plural(n, 'sit')}, the main one in ${main}. ${mornings} in the morning, ${n - mornings} in the evening.`,
    responses: 'What I did:',
    response: (name, n, equanimity) =>
      `${name} (${n}${equanimity === null ? '' : `, equanimity ${equanimity}`})`,
    sits: 'EVERY SIT',
    sitParts: { morning: 'morning', evening: 'evening' },
    noLog: 'Not logged',
    labels: {
      before: 'Mind before',
      difficulties: 'Difficulties',
      after: 'Mind after',
      context: 'Day',
      note: 'Note',
    },
    reflection: 'MY REFLECTION ON DAILY LIFE',
    earlier: 'EARLIER CHECK-INS',
    nextStep: 'Next step I chose',
    steps: { add: 'add a minute', stay: 'stay', back: 'go back a minute' },
  },

  manual: {
    addTitle: 'Add a meditation',
    editTitle: 'Edit meditation',
    add: 'Add',
    startedAt: 'Started at',
    endedAt: (time) => `Ended at ${time}`,
    startTime: (time) => `Start time, ${time}`,
    earlier: '15 minutes earlier',
    later: '15 minutes later',
    length: 'Length',
    lengthInMinutes: 'Length in minutes',
    group: 'Group sitting',
    shorter: (n) => `${n} minutes shorter`,
    longer: (n) => `${n} minutes longer`,
    inFuture: (time) =>
      `That ends at ${time}, which is still to come. Pick an earlier time or day.`,
    overlap: (time, minutes, editing) =>
      `You already have a meditation at that time: ${time}, ${minutes} min. ` +
      `You can still ${editing ? 'save' : 'add'} this one.`,
    deleteTitle: 'Delete this meditation?',
    deleteText: 'It will no longer count in your statistics or streak.',
    day: 'Day',
    today: 'Today',
    yesterday: 'Yesterday',
    otherDay: 'Other day',
    hasSession: (day) => `${day}, has a session`,
    outline: 'Outline: you already have a session that day',
  },

  stats: {
    title: 'Your Practice',
    currentStreak: (text) => `Current streak: ${text}`,
    periods: { week: 'Week', month: 'Month', year: 'Year' },
    recent: 'Recent sessions',
    noSessions: 'No sessions yet.',
    seeAll: (n) => `See all ${n} sessions`,
    allSessions: 'All sessions',
    openSession: (day, time, minutes) => `Open ${day}, ${time}, ${minutes} min`,
    addedByHand: (time) => `${time}, added by hand`,
    groupSitting: (time) => `${time}, group sitting`,
    standsOut: 'What stands out',
    noInsights: 'Patterns in your practice will show up here after a few sessions.',
    fromScores: 'From all your scores',
    missingScores: (n) =>
      `After ${n} more scored ${n === 1 ? 'sit' : 'sits'}, the app will start looking ` +
      'for what goes with more equanimity and awareness.',
    noPattern: (n) => `No clear pattern yet (${n})`,
    howItFelt: 'How it felt',
    howItFeltHint: (month) => `${month}, from the scores you give after each sit`,
    scoreTile: (name, average, detail) => `${name}, average ${average ?? 'none'}, ${detail}`,
    scoreDay: (month, day, label) => `${month} ${day}, ${label}`,
    noSession: 'no session',
    notScored: 'not scored',
    outline: 'Outline: not scored',
  },

  chart: {
    minutes: 'Minutes',
    thisWeek: 'This week',
    lastWeek: 'Last week',
    none: 'None yet',
    week: (summary) => `Minutes per day this week. ${summary}`,
    month: (name, time, n) => `Running total for ${name}: ${time} after ${n} days`,
    year: (year, summary) => `Time per month in ${year}. ${summary}`,
  },

  // The summary of a week, month or year. `month` is always 0 to 11.
  review: {
    daysPractised: (n, total) => `${n} of ${total}`,
    daysPractisedLabel: 'days practised',
    averageLabel: 'average session',
    longestLabel: 'longest session',
    streakLabel: 'longest streak',

    week: 'This week so far',
    month: (month) => `${MONTHS[month]} so far`,
    year: (year) => `${year} so far`,
    emptyWeek: 'No sessions yet this week',
    emptyMonth: (month) => `No sessions yet in ${MONTHS[month]}`,
    emptyYear: (year) => `No sessions yet in ${year}`,
    firstWeek: 'Your first week of practice',
    firstMonth: 'Your first month of practice',

    // What a total is compared with, for the three lines after them.
    lastWeek: 'last week',
    lastWeekUntil: (weekday) => `by ${WEEKDAYS[weekday]} last week`,
    inMonth: (month) => `in ${MONTHS[month]}`,
    monthUntilNow: (month) => `by this point in ${MONTHS[month]}`,
    yearUntilNow: (year) => `by this point in ${year}`,
    same: (reference) => `The same as ${reference}`,
    more: (time, reference) => `${time} more than ${reference}`,
    less: (time, reference) => `${time} less than ${reference}`,

    monthsOfPractice: (n) => `${plural(n, 'month')} of practice`,
    fullestMonth: (month, isCurrent, time) =>
      `${MONTHS[month]} ${isCurrent ? 'is' : 'was'} your fullest month, ${time}`,

    noScores: 'No scores yet',
    sessions: (n) => plural(n, 'session'),
    scoreInMonth: (score, month) => `${score} in ${short(MONTHS[month])}`,
  },

  dayParts: {
    morning: { anchor: 'Mornings are your anchor', when: 'in the morning' },
    afternoon: { anchor: 'Afternoons are your anchor', when: 'in the afternoon' },
    evening: { anchor: 'Evenings are your anchor', when: 'in the evening' },
    night: { anchor: 'Late nights are your anchor', when: 'after midnight' },
  },

  insights: {
    started: (n, total, when) => `${n} of ${total} sessions started ${when}`,
    lastWeekWas: (n, total) => `Last week it was ${n} of ${total}.`,
    lastWeekEmpty: 'Last week had no sessions.',
    steady: 'Your session length is steady',
    longer: 'Your sessions are getting longer',
    shorter: 'Your sessions are shorter lately',
    lengthByMonth: (now, before, month) =>
      now === before
        ? `${now} min on average, the same as in ${MONTHS[month]}.`
        : `${now} min on average, ${now > before ? 'up' : 'down'} from ${before} in ${MONTHS[month]}.`,
    lengthByYear: (now, before, since, from, to) =>
      `${now} min on average since ${MONTHS[since]}, ${before} from ${MONTHS[from]} to ${MONTHS[to]}.`,
    ahead: 'Ahead of your usual pace',
    behind: 'A quieter week than usual',
    onPace: 'Right on your usual pace',
    usualPace: (time, weekday) => `You usually reach ${time} by ${WEEKDAYS[weekday]}.`,
    todayFullest: 'Today is your fullest day',
    wasFullest: (weekday) => `${WEEKDAYS[weekday]} was your fullest day`,
    minsAcross: (minutes, n) => `${minutes} min across ${plural(n, 'session')}.`,
    isFullest: (weekday) => `${WEEKDAYS[weekday]} is your fullest day`,
    typicalDay: (minutes, weekday) => `${minutes} min on a typical ${WEEKDAYS[weekday]}.`,
    daysInARow: (n) => `${n} days in a row`,
    longestStreak: (from, to) => `Longest streak, ${from} to ${to}.`,
    longestSession: (minutes) => `Longest session: ${minutes} min`,
    longestSessionDay: (weekday, day) => `${WEEKDAYS[weekday]}, ${day}.`,
  },

  // `when` ends a title. `at` and `rest` follow the two averages in the detail.
  patterns: {
    higher: {
      equanimity: (when) => `You’re more equanimous ${when}`,
      awareness: (when) => `Your awareness is steadier ${when}`,
    },
    lower: {
      equanimity: (when) => `You’re less equanimous ${when}`,
      awareness: (when) => `Your awareness is less steady ${when}`,
    },
    averages: (name, one, at, other, rest) => `${name} ${one} ${at}, ${other} ${rest}.`,
    averagesAgain: (name, one, other) => `${name} ${one} and ${other}.`,

    timeOfDay: {
      name: 'Time of day',
      rest: 'at other times',
      same: 'Your scores are about the same at every time of day.',
      unsure: 'Can’t tell yet whether the time of day matters.',
      needs: 'Needs a few scored sits at two different times of day.',
    },
    length: {
      name: 'Session length',
      short: {
        when: 'in shorter sits',
        at: (low) => `under ${low} min`,
        rest: (low) => `from ${low} min on`,
      },
      middle: {
        when: (from, to) => `in sits of ${from} to ${to} min`,
        at: (from, to) => `from ${from} to ${to} min`,
        rest: 'in other sits',
      },
      long: {
        when: 'in longer sits',
        at: (high) => `from ${high} min on`,
        rest: (high) => `under ${high} min`,
      },
      same: 'Your scores are about the same in shorter and longer sits.',
      unsure: 'Can’t tell yet whether the length matters.',
      needs: 'Needs a few more scored sits of different lengths.',
    },
    regularity: {
      name: 'Regularity',
      satBefore: { when: 'when you sat the day before', at: 'after sitting the day before' },
      dayOff: { when: 'after a day off', at: 'after a day off' },
      same: 'Your scores are about the same whether or not you sat the day before.',
      unsure: 'Can’t tell yet whether a day off matters.',
      needs: 'Needs a few scored sits after a day off, and a few without one.',
    },
    dayOfWeek: {
      name: 'Day of the week',
      on: (weekday) => `on ${WEEKDAYS[weekday]}s`,
      rest: 'on other days',
      same: 'Your scores are about the same on every day.',
      unsure: 'Can’t tell yet whether the day matters.',
      needs: 'Needs a few weeks of scored sits.',
    },
    trend: {
      name: 'Trend',
      thisWeek: 'this week',
      lastWeeks: (n) => `in the last ${n} weeks`,
      before: 'before',
      rising: {
        equanimity: 'Your equanimity is growing',
        awareness: 'Your awareness is getting steadier',
      },
      falling: {
        equanimity: 'Your equanimity is lower lately',
        awareness: 'Your awareness is less steady lately',
      },
      same: 'Your scores have been steady over the last weeks.',
      unsure: 'Can’t tell yet whether your scores are changing.',
      needs: 'Needs a few scored sits in two different weeks.',
    },
    awarenessAndEquanimity: {
      name: 'Awareness and equanimity',
      together: 'You’re more equanimous when your awareness is steady',
      opposite: 'You’re more equanimous when your awareness is less steady',
      detail: (high, low) => `Equanimity ${high} when awareness is 4 or 5, ${low} when it is lower.`,
      same: 'Your equanimity is about the same whether or not your awareness was steady.',
      unsure: 'Can’t tell yet whether awareness and equanimity go together.',
      needs: 'Needs a few scored sits with a high awareness and a few with a low one.',
    },
    best: {
      name: 'Your most balanced sits',
      needs: 'Needs a few more sits with both scores.',
      none: 'No sit has scored 4 or 5 on both yet.',
      mostly: (when) => `Your most balanced sits are mostly ${when}`,
      mostlyDetail: (best, total, inPart, when) =>
        `${best} of ${total} sits scored 4 or 5 on both, ` +
        `${inPart === best ? 'all of them' : `${inPart} of those ${best}`} ${when}.`,
      longer: 'Your most balanced sits are the longer ones',
      shorter: 'Your most balanced sits are the shorter ones',
      lengthDetail: (best, total, bestMins, restMins) =>
        `${best} of ${total} sits scored 4 or 5 on both. ` +
        `They last ${bestMins} min on average, the others ${restMins}.`,
      nothing: (best, total) =>
        `${best} of ${total} sits scored 4 or 5 on both. Nothing clear sets them apart yet.`,
    },
    steadiness: {
      name: 'Steadiness',
      changesMost: {
        equanimity: 'Equanimity changes most from sit to sit',
        awareness: 'Awareness changes most from sit to sit',
      },
      detail: (one, other) =>
        `It moves ${one} points on average from one sit to the next, the other ${other}.`,
      same: 'Your scores change about as much as each other from sit to sit.',
      unsure: 'Can’t tell yet whether one score changes more than the other.',
      needs: 'Needs a few more scored sits.',
    },
  },

  notifications: {
    sessionChannel: 'Meditation Session',
    reminderChannel: 'Streak reminder',
    bellChannel: (bell) => `Bell – ${bell}`,
    preparing: 'Preparing',
    meditating: 'Meditating',
    paused: 'Session paused',
    begins: 'Your meditation begins now.',
    complete: 'Your meditation is complete.',
  },

  // {n} is the current streak, {n+1} what it becomes after today's session. The
  // position of a phrase is stored, so both languages need the same ones in order.
  reminders: {
    encouragement: [
      'Your cushion is waiting. Even five minutes counts.',
      "{n} days of showing up for yourself. Ready for today's sit?",
      'The day is winding down. A good moment to sit.',
      'Busy day? Take a few quiet minutes before it ends.',
      "You don't need a perfect session. Just sit.",
      'Perfect is the enemy of good. Just sit.',
    ],
    streak: [
      '{n} days in a row. Keep it going with a short sit tonight.',
      'Your {n}-day streak is still alive. A few minutes will keep it.',
      "You've built {n} days of practice. Don't let today slip by.",
      "{n} days didn't happen by accident. Sit tonight and make it {n+1}.",
      "There's still time today to protect your {n}-day streak.",
    ],
    milestone: [
      'Tonight could be day {n+1}. Sit to get there.',
      'One sit tonight and you reach {n+1} days.',
    ],
  },

  permissions: {
    notNow: 'Not now',
    openSettings: 'Open settings',
    alarmsTitle: 'Allow exact alarms',
    alarmsText:
      'To make sure your meditation bells always ring on time — even with the screen off — please allow Jhanna to schedule exact alarms in the next screen.',
    batteryTitle: 'Disable battery optimization',
    batteryText:
      'Battery optimization can delay or silence meditation bells while your screen is off. For reliable bells, please exclude Jhanna from battery optimization in the next screen.',
  },
};
