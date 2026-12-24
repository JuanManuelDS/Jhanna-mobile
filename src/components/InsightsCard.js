import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import StatsCard from './StatsCard';

function InsightRow({ icon, title, detail, isFirst }) {
  return (
    <View
      className={`flex-row items-center gap-3 pt-3.5 ${
        isFirst ? '' : 'mt-3.5 border-t border-sand/25'
      }`}
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-terracotta/20">
        <MaterialCommunityIcons name={icon} size={20} color="#A0654A" />
      </View>
      <View className="flex-1">
        <Text className="font-sans-semibold text-[15px] leading-5 text-ink">{title}</Text>
        <Text className="mt-0.5 font-sans text-[13px] leading-[18px] text-ink">{detail}</Text>
      </View>
    </View>
  );
}

function UnclearPatterns({ patterns }) {
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-[18px] rounded-2xl border border-brown/40">
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-[48px] flex-row items-center justify-between px-4 py-2.5"
      >
        <Text className="font-sans-medium text-sm text-ink">
          No clear pattern yet ({patterns.length})
        </Text>
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={20} color="#A0654A" />
      </Pressable>
      {open &&
        patterns.map(({ name, detail }) => (
          <View key={name} className="mx-4 border-t border-sand/25 py-3">
            <Text className="font-sans-semibold text-sm text-ink">{name}</Text>
            <Text className="font-sans text-[13px] leading-[18px] text-ink">{detail}</Text>
          </View>
        ))}
    </View>
  );
}

// `insights` follow the chosen period. `patterns` come from every rated session.
export default function InsightsCard({ insights, patterns }) {
  const { missing, clear, unclear } = patterns;
  return (
    <StatsCard title="What stands out" className="mt-3.5" testID="insights-card">
      {insights.length === 0 && (
        <Text className="mt-2 font-sans text-[13px] leading-[19px] text-ink">
          Patterns in your practice will show up here after a few sessions.
        </Text>
      )}
      {insights.map((insight, i) => (
        <InsightRow key={insight.title} {...insight} isFirst={i === 0} />
      ))}

      <View className="mt-[18px] border-t border-sand/25 pt-4" testID="score-patterns">
        <Text accessibilityRole="header" className="font-sans-semibold text-[13px] text-ink">
          From all your scores
        </Text>
        {missing > 0 && (
          <Text className="mt-1 font-sans text-[13px] leading-[19px] text-ink">
            After {missing} more scored {missing === 1 ? 'sit' : 'sits'}, the app will start looking
            for what goes with a better focus, body and metta.
          </Text>
        )}
        {clear.map((pattern, i) => (
          <InsightRow key={pattern.name} {...pattern} isFirst={i === 0} />
        ))}
        {unclear.length > 0 && <UnclearPatterns patterns={unclear} />}
      </View>
    </StatsCard>
  );
}
