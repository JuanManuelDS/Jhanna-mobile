// Streak helpers.
//
// `current` is the number of consecutive calendar days ending today on which
// the user meditated. If today has no session, the current streak is 0 —
// the previous run is "broken" until the user meditates again today.
//
// `longest` is the longest run of consecutive days ever recorded across all
// sessions.

export function computeStreakFromSessions(sessions, todayISO) {
  const dates = Array.from(new Set(sessions.map((s) => s.date))).sort();
  if (dates.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    if (offsetDate(dates[i - 1], 1) === dates[i]) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const dateSet = new Set(dates);
  const yesterday = offsetDate(todayISO, -1);
  const anchor = dateSet.has(todayISO) ? todayISO : dateSet.has(yesterday) ? yesterday : null;
  if (!anchor) return { current: 0, longest };

  let current = 0;
  let cursor = anchor;
  while (dateSet.has(cursor)) {
    current++;
    cursor = offsetDate(cursor, -1);
  }

  return { current, longest: Math.max(longest, current) };
}

export function offsetDate(isoDate, days) {
  const d = new Date(isoDate + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
