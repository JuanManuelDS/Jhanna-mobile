import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import StatsCard from './StatsCard';
import { getMonthScores } from '../utils/insights';
import { RATING_VALUES } from '../utils/ratings';

// One hue from light (1) to dark (5).
const SHADES = ['#F6DFCC', '#F0C4A3', '#E3A17C', '#A5623F', '#6E3D2B'];
const DARK_TEXT = '#4A2A1D';
const LIGHT_TEXT = '#FFF8F0';
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function ScoreTile({ question, selected, onPress }) {
  const { name, average, detail } = question;
  const color = selected ? 'text-offwhite' : 'text-ink';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, average ${average === '–' ? 'none' : average}, ${detail}`}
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
  let label = 'no session';
  if (score) label = `${score} of 5`;
  else if (practised) label = 'not scored';

  return (
    <View
      testID="score-day"
      accessible
      accessibilityLabel={`${month} ${day}, ${label}`}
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

function Calendar({ month, offset, days, question }) {
  const cells = [...Array(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <StatsCard className="mt-3.5" testID="score-calendar">
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className="font-serif text-2xl text-brown">
          {month}
        </Text>
        <Text className="font-sans-semibold text-sm text-ink">{question.name}</Text>
      </View>

      <View className="mt-3 flex-row">
        {WEEKDAYS.map((name) => (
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
        <Text className="ml-auto font-sans text-xs text-ink">Outline: not scored</Text>
      </View>
    </StatsCard>
  );
}

// Always shows the current month, whichever period is chosen above.
export default function ScoresSection({ sessions, today }) {
  const [selectedId, setSelectedId] = useState('focus');
  const { month, offset, days, questions } = useMemo(
    () => getMonthScores(sessions, today),
    [sessions, today]
  );
  const selected = questions.find((q) => q.id === selectedId);

  return (
    <View testID="scores-section">
      <View className="mt-7 px-1">
        <Text accessibilityRole="header" className="font-serif text-2xl text-brown">
          How it felt
        </Text>
        <Text className="font-sans text-sm text-ink">
          {month}, from the scores you give after each sit
        </Text>
      </View>
      <View className="mt-3.5 flex-row gap-2.5">
        {questions.map((q) => (
          <ScoreTile
            key={q.id}
            question={q}
            selected={q.id === selectedId}
            onPress={() => setSelectedId(q.id)}
          />
        ))}
      </View>
      <Calendar month={month} offset={offset} days={days} question={selected} />
    </View>
  );
}
