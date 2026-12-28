import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import MonthArrow from './MonthArrow';
import StatsCard from './StatsCard';
import { getMonthScores, mondayFirst, monthsOfScores } from '../utils/insights';
import { OLD_RATING_IDS, RATING_IDS, RATING_VALUES } from '../utils/ratings';
import { useStrings } from '../i18n';

// One hue from light (1) to dark (5).
const SHADES = ['#F6DFCC', '#F0C4A3', '#E3A17C', '#A5623F', '#6E3D2B'];
const DARK_TEXT = '#4A2A1D';
const LIGHT_TEXT = '#FFF8F0';

function ScoreTile({ question, selected, onPress }) {
  const t = useStrings();
  const { name, average, detail } = question;
  const color = selected ? 'text-offwhite' : 'text-ink';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t.stats.scoreTile(name, average === '–' ? null : average, detail)}
      accessibilityState={{ selected }}
      className={`flex-1 rounded-2xl border px-3 py-3.5 ${
        selected ? 'border-brown bg-brown' : 'border-sand/30 bg-offwhite/80'
      }`}
    >
      <Text className={`font-sans-semibold text-sm ${color}`}>{name}</Text>
      <Text className={`font-serif text-[28px] leading-[36px] ${color}`}>{average}</Text>
      <Text className={`font-sans text-xs ${color}`}>{detail}</Text>
    </Pressable>
  );
}

function DayCell({ month, day, practised, score }) {
  const t = useStrings();
  let label = t.stats.noSession;
  if (score) label = t.ratings.outOfFive(score);
  else if (practised) label = t.stats.notScored;

  return (
    <View
      testID="score-day"
      accessible
      accessibilityLabel={t.stats.scoreDay(month, day, label)}
      className="h-11 flex-1 items-center justify-center px-0.5"
    >
      <View
        className={`aspect-square w-full max-w-[36px] items-center justify-center rounded-full ${
          practised && !score ? 'border-[1.5px] border-brown/40' : ''
        }`}
        style={score ? { backgroundColor: SHADES[score - 1] } : null}
      >
        <Text
          className="font-sans-semibold text-[13px] text-ink"
          style={score ? { color: score > 3 ? LIGHT_TEXT : DARK_TEXT } : null}
        >
          {day}
        </Text>
      </View>
    </View>
  );
}

function Calendar({ scores, question, monthsBack, oldest, onMove }) {
  const t = useStrings();
  const { month, title, offset, days } = scores;
  const cells = [...Array(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <StatsCard className="mt-3.5" testID="score-calendar">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-2">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            className="font-serif text-2xl text-brown"
          >
            {title}
          </Text>
          <Text className="font-sans-semibold text-sm text-ink">{question.name}</Text>
        </View>
        {oldest > 0 && (
          <View className="flex-row gap-2">
            <MonthArrow
              icon="chevron-left"
              label={t.common.previousMonth}
              disabled={monthsBack >= oldest}
              onPress={() => onMove(monthsBack + 1)}
            />
            <MonthArrow
              icon="chevron-right"
              label={t.common.nextMonth}
              disabled={monthsBack === 0}
              onPress={() => onMove(monthsBack - 1)}
            />
          </View>
        )}
      </View>

      <View className="mt-3 flex-row">
        {mondayFirst(t.format.weekdaysShort).map((name) => (
          <Text key={name} className="flex-1 text-center font-sans-medium text-xs text-ink">
            {name}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} className="mt-1 flex-row">
          {week.map((cell, i) =>
            cell ? (
              <DayCell
                key={cell.date}
                month={month}
                day={cell.day}
                practised={cell.practised}
                score={cell.scores[question.id]}
              />
            ) : (
              <View key={`empty-${i}`} className="h-11 flex-1 px-0.5" />
            )
          )}
        </View>
      ))}

      <View className="mt-3 flex-row flex-wrap items-center gap-1.5">
        <Text className="font-sans text-xs text-ink">{question.low}</Text>
        {RATING_VALUES.map((n) => (
          <View key={n} className="h-4 w-4 rounded-full" style={{ backgroundColor: SHADES[n - 1] }} />
        ))}
        <Text className="font-sans text-xs text-ink">{question.high}</Text>
        <Text className="ml-auto font-sans text-xs text-ink">{t.stats.outline}</Text>
      </View>
    </StatsCard>
  );
}

// Opens on the current month, whichever period is chosen above. The arrows go
// back as far as the first rated session, and only show once there is one in an
// earlier month.
export default function ScoresSection({ sessions, today }) {
  const t = useStrings();
  const [selectedId, setSelectedId] = useState(RATING_IDS[0]);
  const [monthsBack, setMonthsBack] = useState(0);
  const oldest = useMemo(() => monthsOfScores(sessions, today), [sessions, today]);
  const scores = useMemo(
    () => getMonthScores(sessions, today, monthsBack),
    [sessions, today, monthsBack, t]
  );
  const { title, questions } = scores;
  // Not every month has the same questions.
  const selected = questions.find((q) => q.id === selectedId) ?? questions[0];
  const rows = [RATING_IDS, OLD_RATING_IDS]
    .map((ids) => questions.filter((q) => ids.includes(q.id)))
    .filter((row) => row.length);

  return (
    <View testID="scores-section">
      <View className="mt-7 px-1">
        <Text accessibilityRole="header" className="font-serif text-2xl text-brown">
          {t.stats.howItFelt}
        </Text>
        <Text className="font-sans text-sm text-ink">
          {t.stats.howItFeltHint(title)}
        </Text>
      </View>
      {rows.map((row) => (
        <View key={row[0].id} className="mt-3.5 flex-row gap-2.5">
          {row.map((q) => (
            <ScoreTile
              key={q.id}
              question={q}
              selected={q.id === selected.id}
              onPress={() => setSelectedId(q.id)}
            />
          ))}
        </View>
      ))}
      <Calendar
        scores={scores}
        question={selected}
        monthsBack={monthsBack}
        oldest={oldest}
        onMove={setMonthsBack}
      />
    </View>
  );
}
