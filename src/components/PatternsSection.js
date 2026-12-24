import { Fragment, useMemo } from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, Line, Circle, Text as SvgText } from 'react-native-svg';
import PeriodTabs from './PeriodTabs';
import StatsCard from './StatsCard';
import { getPatterns } from '../utils/patterns';
import { RATING_QUESTIONS, RATING_VALUES } from '../utils/ratings';

const HIGHLIGHT = '#A0654A';
const GRID = 'rgba(200, 169, 110, 0.35)';
const CARD = '#FDF4EA';
const SCORE_TABS = RATING_QUESTIONS.map(({ id, name }) => ({ label: name, value: id }));

const W = 312;
const H = 140;
const LEFT = 24;
const RIGHT = 20;
const TOP = 20;
const BOTTOM = 112;
const LABEL = { fontFamily: 'DMSans_500Medium', fontSize: 12, fill: '#7A4632' };

function Bar({ label, count, value, share, highlight }) {
  return (
    <View
      testID="pattern-bar"
      accessible
      accessibilityLabel={`${label}, ${value}, ${count}`}
      className="mt-3"
    >
      <View className="flex-row items-center justify-between">
        <Text className="font-sans-medium text-[13px] text-ink">{label}</Text>
        <Text className="font-sans text-xs text-ink">{count}</Text>
      </View>
      <View className="mt-1 flex-row items-center">
        <View className="flex-1">
          <View
            className={`h-[18px] rounded-r ${highlight ? 'bg-brown' : 'bg-terracotta'}`}
            style={{ width: `${Math.round(share * 100)}%` }}
          />
        </View>
        <Text className="w-9 text-right font-sans-semibold text-[15px] text-ink">{value}</Text>
      </View>
    </View>
  );
}

// Weekly averages on the full 1–5 scale. A week without scores leaves a gap.
function TrendChart({ weeks }) {
  const x = (i) => LEFT + 12 + (i * (W - LEFT - RIGHT - 12)) / (weeks.length - 1);
  const y = (score) => BOTTOM - ((score - 1) / 4) * (BOTTOM - TOP);
  const line = weeks
    .map(({ average }, i) =>
      average === null ? '' : `${weeks[i - 1]?.average ? 'L' : 'M'}${x(i).toFixed(1)},${y(average).toFixed(1)}`
    )
    .join('');
  const lastIndex = weeks.findLastIndex((w) => w.average !== null);
  // Every second date when there are many, always including the latest.
  const every = weeks.length > 4 ? 2 : 1;
  const summary = weeks
    .filter((w) => w.average !== null)
    .map((w) => `${w.label} ${w.average.toFixed(1)}`)
    .join(', ');

  return (
    <View
      testID="trend-chart"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Average per week, starting on: ${summary}`}
      style={{ width: '100%', aspectRatio: W / H, marginTop: 8 }}
    >
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
        {RATING_VALUES.map((n) => (
          <Fragment key={n}>
            <Line x1={LEFT} x2={W} y1={y(n)} y2={y(n)} stroke={GRID} strokeWidth={1} />
            <SvgText {...LABEL} textAnchor="end" x={LEFT - 10} y={y(n) + 4}>
              {n}
            </SvgText>
          </Fragment>
        ))}
        <Path d={line} fill="none" stroke={HIGHLIGHT} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {weeks.map(({ label, average }, i) => (
          <Fragment key={label}>
            {average !== null && (
              <Circle cx={x(i)} cy={y(average)} r={4.5} fill={HIGHLIGHT} stroke={CARD} strokeWidth={2} />
            )}
            {(weeks.length - 1 - i) % every === 0 && (
              <SvgText {...LABEL} textAnchor="middle" x={x(i)} y={H - 6}>
                {label}
              </SvgText>
            )}
          </Fragment>
        ))}
        <SvgText
          {...LABEL}
          fontFamily="DMSans_600SemiBold"
          textAnchor="middle"
          x={x(lastIndex)}
          y={y(weeks[lastIndex].average) - 9}
        >
          {weeks[lastIndex].average.toFixed(1)}
        </SvgText>
      </Svg>
    </View>
  );
}

function PatternCard({ title, headline, detail, bars, weeks, foot }) {
  return (
    <StatsCard className="mt-3.5" testID="pattern-card">
      <Text className="font-sans-medium text-[13px] text-ink">{title}</Text>
      <Text accessibilityRole="header" className="mt-1 font-serif text-xl leading-[26px] text-brown">
        {headline}
      </Text>
      {detail ? <Text className="mt-1.5 font-sans text-sm leading-5 text-ink">{detail}</Text> : null}
      {weeks ? <TrendChart weeks={weeks} /> : null}
      {bars?.map((bar) => <Bar key={bar.label} {...bar} />)}
      {foot ? <Text className="mt-3.5 font-sans text-xs text-ink">{foot}</Text> : null}
    </StatsCard>
  );
}

function GroupTitle({ children }) {
  return (
    <Text accessibilityRole="header" className="mt-7 px-1 font-serif text-2xl text-brown">
      {children}
    </Text>
  );
}

// Uses every rated session, not only the month shown in the calendar.
export default function PatternsSection({ sessions, today, scoreId, onScoreChange }) {
  const { scored, missing, byScore, between } = useMemo(
    () => getPatterns(sessions, today),
    [sessions, today]
  );

  if (missing) {
    return (
      <StatsCard title="Patterns need a little time" className="mt-3.5" testID="patterns-waiting">
        <Text className="mt-1.5 font-sans text-sm leading-5 text-ink">
          After {missing} more scored {missing === 1 ? 'sit' : 'sits'}, this is where you will see
          what goes with an easier focus, a clearer body and an easier metta.
        </Text>
      </StatsCard>
    );
  }

  const chosen = byScore[scoreId];
  const waiting = [...chosen.waiting, ...between.waiting];

  return (
    <View testID="patterns-section">
      <GroupTitle>Patterns</GroupTitle>
      <Text className="mb-3.5 px-1 font-sans text-sm text-ink">From all your {scored} scored sits</Text>
      <PeriodTabs options={SCORE_TABS} value={scoreId} onChange={onScoreChange} />
      {chosen.patterns.map((pattern) => (
        <PatternCard key={pattern.title} {...pattern} />
      ))}

      {between.patterns.length > 0 && <GroupTitle>Between your scores</GroupTitle>}
      {between.patterns.map((pattern) => (
        <PatternCard key={pattern.title} {...pattern} />
      ))}

      {waiting.length > 0 && (
        <StatsCard title="Still to come" className="mt-3.5" testID="patterns-to-come">
          <Text className="mt-1.5 font-sans text-sm leading-5 text-ink">
            {waiting.join(', ')}. These need more scored sits, or more variety between them.
          </Text>
        </StatsCard>
      )}
      <Text className="mt-4 px-4 text-center font-sans text-xs text-ink">
        These are patterns in your own sits, not proof that one thing causes another.
      </Text>
    </View>
  );
}
