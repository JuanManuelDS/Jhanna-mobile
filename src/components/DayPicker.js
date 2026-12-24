import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MonthArrow from './MonthArrow';
import { addDays, mondayFirst, parseISO, toISO } from '../utils/insights';
import { useStrings } from '../i18n';

function monthsBetween(from, to) {
  const [a, b] = [parseISO(from), parseISO(to)];
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
}

function DayButton({ label, icon, selected, expanded, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, expanded }}
      className={`h-11 grow flex-row items-center justify-center gap-1 rounded-[14px] border-[1.5px] px-2 ${
        selected ? 'border-brown bg-brown' : 'border-brown/30'
      }`}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={16} color={selected ? '#FFF8F0' : '#7A4632'} />
      ) : null}
      <Text className={`font-sans-medium text-sm ${selected ? 'text-offwhite' : 'text-ink'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function CalendarDay({ date, day, selected, practised, disabled, onPress }) {
  const t = useStrings();
  let look = 'border-transparent';
  if (selected) look = 'border-brown bg-brown';
  else if (practised) look = 'border-brown/40';
  const label = t.format.longDay(parseISO(date));
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={practised ? t.manual.hasSession(label) : label}
      accessibilityState={{ selected, disabled }}
      className={`h-11 flex-1 items-center justify-center px-0.5 ${disabled ? 'opacity-40' : ''}`}
    >
      <View
        className={`aspect-square w-full max-w-[36px] items-center justify-center rounded-full border-[1.5px] ${look}`}
      >
        <Text className={`font-sans-semibold text-[13px] ${selected ? 'text-offwhite' : 'text-ink'}`}>
          {day}
        </Text>
      </View>
    </Pressable>
  );
}

function Calendar({ value, today, practised, onChange }) {
  const t = useStrings();
  const [monthsBack, setMonthsBack] = useState(() => Math.max(monthsBetween(value, today), 0));
  const now = parseISO(today);
  const first = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const title =
    first.getFullYear() === now.getFullYear()
      ? t.format.month(first.getMonth())
      : t.format.monthYear(first.getMonth(), first.getFullYear());
  const cells = [
    ...Array((first.getDay() + 6) % 7).fill(null),
    ...Array.from({ length }, (_, i) => addDays(toISO(first), i)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <View className="mt-3" testID="day-calendar">
      <View className="flex-row items-center gap-2">
        <Text accessibilityRole="header" className="flex-1 font-serif text-2xl text-brown">
          {title}
        </Text>
        <MonthArrow
          icon="chevron-left"
          label={t.common.previousMonth}
          disabled={false}
          onPress={() => setMonthsBack(monthsBack + 1)}
        />
        <MonthArrow
          icon="chevron-right"
          label={t.common.nextMonth}
          disabled={monthsBack === 0}
          onPress={() => setMonthsBack(monthsBack - 1)}
        />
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
          {week.map((date, i) =>
            date ? (
              <CalendarDay
                key={date}
                date={date}
                day={parseISO(date).getDate()}
                selected={date === value}
                practised={practised.has(date)}
                disabled={date > today}
                onPress={() => onChange(date)}
              />
            ) : (
              <View key={`empty-${i}`} className="h-11 flex-1" />
            )
          )}
        </View>
      ))}
      <Text className="mt-2 font-sans text-[13px] text-ink">
        {t.manual.outline}
      </Text>
    </View>
  );
}

// Today and yesterday are one tap away, and a calendar opens for any other day.
export default function DayPicker({ value, today, sessions, onChange }) {
  const t = useStrings();
  const [open, setOpen] = useState(false);
  const practised = useMemo(() => new Set(sessions.map((s) => s.date)), [sessions]);
  const yesterday = addDays(today, -1);
  const isOther = value !== today && value !== yesterday;

  const pick = (date) => () => {
    setOpen(false);
    onChange(date);
  };

  return (
    <View className="rounded-2xl border border-sand/30 bg-offwhite/50 px-4 py-3">
      <Text className="font-sans-medium text-sm text-ink">{t.manual.day}</Text>
      <View className="mt-2 flex-row gap-2">
        <DayButton label={t.manual.today} selected={value === today} onPress={pick(today)} />
        <DayButton label={t.manual.yesterday} selected={value === yesterday} onPress={pick(yesterday)} />
        <DayButton
          label={isOther ? t.format.weekdayDay(parseISO(value)) : t.manual.otherDay}
          icon="calendar-blank-outline"
          selected={isOther}
          expanded={open}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open ? (
        <Calendar value={value} today={today} practised={practised} onChange={onChange} />
      ) : null}
    </View>
  );
}
