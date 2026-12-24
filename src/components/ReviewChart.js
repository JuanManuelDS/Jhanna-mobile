import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Svg, { G, Path, Line, Circle, Text as SvgText } from 'react-native-svg';
import { axisTicks, formatMins } from '../utils/insights';

// One pair of colors for every period: brown for what matters most (this week,
// this month, the fullest month), terracotta for the rest.
const HIGHLIGHT = '#A0654A';
const BASE = '#E8936A';
const GRID = 'rgba(200, 169, 110, 0.35)';
const CARD = '#FDF4EA';
const FADED = 0.35;

const W = 312;
const H = 174;
const LEFT = 34;
const TOP = 18;
const BOTTOM = 150;
const LABEL_Y = 168;

const LABEL = {
  textAnchor: 'middle',
  fontFamily: 'DMSans_500Medium',
  fontSize: 12,
  fill: '#7A4632',
};
const VALUE = { ...LABEL, fontFamily: 'DMSans_600SemiBold' };

function barPath(x, y, width) {
  const r = Math.min(4, BOTTOM - y);
  return `M${x},${BOTTOM}V${y + r}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}V${BOTTOM}z`;
}

function linePath(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
}

// One touch area per column, as tall as the chart so short bars are easy to hit.
// Columns without a label have nothing to show and can't be tapped.
function TapColumns({ columns, selected, onSelect }) {
  return (
    <View
      pointerEvents="box-none"
      className="absolute bottom-0 right-0 top-0 flex-row"
      style={{ left: `${(LEFT / W) * 100}%` }}
    >
      {columns.map(({ key, label }, i) =>
        label ? (
          <Pressable
            key={key}
            onPress={() => onSelect(i === selected ? null : i)}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: i === selected }}
            className="flex-1"
          />
        ) : (
          <View key={key} className="flex-1" />
        )
      )}
    </View>
  );
}

function Frame({ ticks, y, label, children, overlay }) {
  return (
    <View testID="review-chart" style={{ width: '100%', aspectRatio: W / H }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        className="h-full w-full"
      >
        <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
          {ticks.map((t) => (
            <Line key={`grid-${t.mins}`} x1={LEFT} x2={W} y1={y(t.mins)} y2={y(t.mins)} stroke={GRID} strokeWidth={1} />
          ))}
          {ticks.map((t) => (
            <SvgText key={`tick-${t.mins}`} {...LABEL} textAnchor="end" x={LEFT - 6} y={y(t.mins) + 4}>
              {t.label}
            </SvgText>
          ))}
          {children}
        </Svg>
      </View>
      {overlay}
    </View>
  );
}

function scale(values, options) {
  const ticks = axisTicks(Math.max(...values, 0), options);
  const top = ticks[ticks.length - 1].mins;
  return { ticks, y: (mins) => BOTTOM - (mins / top) * (BOTTOM - TOP) };
}

function Legend({ items, unit }) {
  return (
    <View className="mt-3 flex-row items-center gap-[18px]">
      {items.map(({ color, label }) => (
        <View key={label} className="flex-row items-center gap-[7px]">
          <View className="h-[13px] w-[13px] rounded" style={{ backgroundColor: color }} />
          <Text className="font-sans text-[13px] text-ink">{label}</Text>
        </View>
      ))}
      {unit ? <Text className="ml-auto font-sans text-[13px] text-ink">{unit}</Text> : null}
    </View>
  );
}

const unitFor = (ticks) => (ticks[1].label.endsWith('h') ? null : 'Minutes');

function WeekChart({ days, hasPrevious }) {
  const [selected, setSelected] = useState(null);
  const { ticks, y } = scale(days.flatMap((d) => [d.mins, d.previousMins]), { alwaysMinutes: true });
  const step = (W - LEFT) / days.length;
  const barW = 14;
  const summary = days
    .filter((d) => d.mins > 0)
    .map((d) => `${d.label} ${d.mins}`)
    .join(', ');

  return (
    <>
      <Frame
        ticks={ticks}
        y={y}
        label={`Minutes per day this week. ${summary || 'None yet'}`}
        overlay={
          <TapColumns
            selected={selected}
            onSelect={setSelected}
            columns={days.map((d) => ({
              key: d.date,
              label:
                d.mins || d.previousMins
                  ? `${d.label}, ${d.mins} min this week, ${d.previousMins} min last week`
                  : null,
            }))}
          />
        }
      >
        {days.map((d, i) => {
          const x = LEFT + i * step + (step - 2 * barW - 2) / 2;
          const currentX = x + barW + 2;
          const isSelected = i === selected;
          const isFaded = selected !== null && !isSelected;
          return (
            <G key={d.date} testID={`day-${i}`} opacity={isFaded ? FADED : 1}>
              {d.previousMins > 0 && (
                <Path testID="previous-bar" d={barPath(x, y(d.previousMins), barW)} fill={BASE} />
              )}
              {d.mins > 0 && (
                <Path testID="current-bar" d={barPath(currentX, y(d.mins), barW)} fill={HIGHLIGHT} />
              )}
              {isSelected && d.previousMins > 0 && (
                <SvgText {...VALUE} textAnchor="end" x={x + barW} y={y(d.previousMins) - 5}>
                  {d.previousMins}
                </SvgText>
              )}
              {d.mins > 0 && !isFaded && (
                <SvgText {...VALUE} textAnchor="start" x={currentX} y={y(d.mins) - 5}>
                  {d.mins}
                </SvgText>
              )}
              <SvgText {...(d.isToday || isSelected ? VALUE : LABEL)} x={LEFT + (i + 0.5) * step} y={LABEL_Y}>
                {d.label}
              </SvgText>
            </G>
          );
        })}
      </Frame>
      <Legend
        items={[
          { color: HIGHLIGHT, label: 'This week' },
          ...(hasPrevious ? [{ color: BASE, label: 'Last week' }] : []),
        ]}
        unit={unitFor(ticks)}
      />
    </>
  );
}

function MonthChart({ name, previousName, length, current, previous }) {
  const { ticks, y } = scale([...current, ...previous]);
  const x = (day) => LEFT + 6 + ((day - 1) * (W - LEFT - 16)) / (length - 1);
  const toPoints = (totals) => totals.map((mins, i) => ({ x: x(i + 1), y: y(mins) }));
  const currentPoints = toPoints(current);
  const last = currentPoints[currentPoints.length - 1];

  return (
    <>
      <Frame
        ticks={ticks}
        y={y}
        label={`Running total for ${name}: ${formatMins(current[current.length - 1])} after ${current.length} days`}
      >
        {previous.length > 0 && (
          <Path testID="previous-line" d={linePath(toPoints(previous))} fill="none" stroke={BASE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}
        <Path testID="current-line" d={linePath(currentPoints)} fill="none" stroke={HIGHLIGHT} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={last.x} cy={last.y} r={5} fill={HIGHLIGHT} stroke={CARD} strokeWidth={2} />
        {[1, 10, 20, Math.min(length, 30)].map((day) => (
          <SvgText key={`day-${day}`} {...LABEL} x={x(day)} y={LABEL_Y}>
            {day}
          </SvgText>
        ))}
      </Frame>
      <Legend
        items={[
          { color: HIGHLIGHT, label: name },
          ...(previous.length ? [{ color: BASE, label: previousName }] : []),
        ]}
        unit={unitFor(ticks)}
      />
    </>
  );
}

function YearChart({ year, months, fullest }) {
  const [selected, setSelected] = useState(null);
  const { ticks, y } = scale(months.map((m) => m.mins));
  const step = (W - LEFT) / months.length;
  const barW = 15;
  // The fullest month stands out until another one is tapped.
  const highlighted = selected ?? fullest;
  const top = months[highlighted];
  const summary = months
    .filter((m) => m.mins > 0)
    .map((m) => `${m.name} ${formatMins(m.mins)}`)
    .join(', ');

  return (
    <Frame
      ticks={ticks}
      y={y}
      label={`Time per month in ${year}. ${summary || 'None yet'}`}
      overlay={
        <TapColumns
          selected={selected}
          onSelect={setSelected}
          columns={months.map((m) => ({
            key: m.name,
            label: m.mins ? `${m.name}, ${formatMins(m.mins)}` : null,
          }))}
        />
      }
    >
      {months.map((m, i) => {
        const centre = LEFT + (i + 0.5) * step;
        return [
          m.mins > 0 && (
            <Path
              key={`bar-${m.name}`}
              testID="month-bar"
              d={barPath(centre - barW / 2, y(m.mins), barW)}
              fill={i === highlighted ? HIGHLIGHT : BASE}
            />
          ),
          <SvgText key={`month-${m.name}`} {...(m.isCurrent ? VALUE : LABEL)} x={centre} y={LABEL_Y}>
            {m.label}
          </SvgText>,
        ];
      })}
      {top && (
        <SvgText {...VALUE} testID="month-value" x={LEFT + (highlighted + 0.5) * step} y={y(top.mins) - 6}>
          {top.mins < 60 ? `${top.mins}m` : `${Math.floor(top.mins / 60)}h`}
        </SvgText>
      )}
    </Frame>
  );
}

const CHARTS = { week: WeekChart, month: MonthChart, year: YearChart };

export default function ReviewChart({ chart }) {
  const { type, ...data } = chart;
  const Chart = CHARTS[type];
  return <Chart {...data} />;
}
