import { View, Text } from 'react-native';
import Svg, { Path, Line, Circle, Text as SvgText } from 'react-native-svg';
import { axisTicks } from '../utils/insights';
import { useStrings } from '../i18n';

// One pair of colors for every period: brown for what matters most (this week,
// this month, the fullest month), terracotta for the rest.
const HIGHLIGHT = '#A0654A';
const BASE = '#E8936A';
const GRID = 'rgba(200, 169, 110, 0.35)';
const CARD = '#FDF4EA';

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

function Frame({ ticks, y, label, children }) {
  return (
    <View
      testID="review-chart"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: '100%', aspectRatio: W / H }}
    >
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
        {ticks.map((tick) => (
          <Line key={`grid-${tick.mins}`} x1={LEFT} x2={W} y1={y(tick.mins)} y2={y(tick.mins)} stroke={GRID} strokeWidth={1} />
        ))}
        {ticks.map((tick) => (
          <SvgText key={`tick-${tick.mins}`} {...LABEL} textAnchor="end" x={LEFT - 6} y={y(tick.mins) + 4}>
            {tick.label}
          </SvgText>
        ))}
        {children}
      </Svg>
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
    <View className="mt-3 flex-row flex-wrap items-center gap-x-[18px] gap-y-1">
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

const unitFor = (ticks, t) => (ticks[1].label.endsWith('h') ? null : t.chart.minutes);

function WeekChart({ days, hasPrevious }) {
  const t = useStrings();
  const { ticks, y } = scale(days.flatMap((d) => [d.mins, d.previousMins]), { alwaysMinutes: true });
  const step = (W - LEFT) / days.length;
  const barW = 14;
  const summary = days
    .filter((d) => d.mins > 0)
    .map((d) => `${d.label} ${d.mins}`)
    .join(', ');

  return (
    <>
      <Frame ticks={ticks} y={y} label={t.chart.week(summary || t.chart.none)}>
        {days.map((d, i) => {
          const x = LEFT + i * step + (step - 2 * barW - 2) / 2;
          const currentX = x + barW + 2;
          return [
            d.previousMins > 0 && (
              <Path key={`prev-${d.date}`} testID="previous-bar" d={barPath(x, y(d.previousMins), barW)} fill={BASE} />
            ),
            d.mins > 0 && (
              <Path key={`cur-${d.date}`} testID="current-bar" d={barPath(currentX, y(d.mins), barW)} fill={HIGHLIGHT} />
            ),
            d.mins > 0 && (
              <SvgText key={`val-${d.date}`} {...VALUE} textAnchor="start" x={currentX} y={y(d.mins) - 5}>
                {d.mins}
              </SvgText>
            ),
            <SvgText key={`day-${d.date}`} {...(d.isToday ? VALUE : LABEL)} x={LEFT + (i + 0.5) * step} y={LABEL_Y}>
              {d.label}
            </SvgText>,
          ];
        })}
      </Frame>
      <Legend
        items={[
          { color: HIGHLIGHT, label: t.chart.thisWeek },
          ...(hasPrevious ? [{ color: BASE, label: t.chart.lastWeek }] : []),
        ]}
        unit={unitFor(ticks, t)}
      />
    </>
  );
}

function MonthChart({ name, previousName, length, current, previous }) {
  const t = useStrings();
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
        label={t.chart.month(name, t.format.mins(current[current.length - 1]), current.length)}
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
        unit={unitFor(ticks, t)}
      />
    </>
  );
}

function YearChart({ year, months, fullest }) {
  const t = useStrings();
  const { ticks, y } = scale(months.map((m) => m.mins));
  const step = (W - LEFT) / months.length;
  const barW = 15;
  const top = months[fullest];
  const summary = months
    .filter((m) => m.mins > 0)
    .map((m) => `${m.name} ${t.format.mins(m.mins)}`)
    .join(', ');

  return (
    <Frame ticks={ticks} y={y} label={t.chart.year(year, summary || t.chart.none)}>
      {months.map((m, i) => {
        const centre = LEFT + (i + 0.5) * step;
        return [
          m.mins > 0 && (
            <Path
              key={`bar-${m.name}`}
              testID="month-bar"
              d={barPath(centre - barW / 2, y(m.mins), barW)}
              fill={i === fullest ? HIGHLIGHT : BASE}
            />
          ),
          <SvgText key={`month-${m.name}`} {...(m.isCurrent ? VALUE : LABEL)} x={centre} y={LABEL_Y}>
            {m.label}
          </SvgText>,
        ];
      })}
      {top && (
        <SvgText {...VALUE} x={LEFT + (fullest + 0.5) * step} y={y(top.mins) - 6}>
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
