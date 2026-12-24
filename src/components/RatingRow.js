import { View, Text, Pressable } from 'react-native';
import { RATING_VALUES } from '../utils/ratings';
import { useStrings } from '../i18n';

// Tapping the selected value again clears it.
export default function RatingRow({ question, low, high, value, onChange }) {
  const t = useStrings();
  return (
    <View className="w-full items-center">
      <Text className="text-center font-sans-medium text-[15px] text-ink">{question}</Text>
      <View className="mt-1 w-full flex-row items-center justify-center">
        <Text className="flex-1 pr-1 text-right font-sans text-xs text-ink">{low}</Text>
        {RATING_VALUES.map((n) => {
          const selected = n === value;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(selected ? null : n)}
              accessibilityRole="button"
              accessibilityLabel={`${question} ${t.ratings.outOfFive(n)}`}
              accessibilityState={{ selected }}
              className="h-12 w-11 items-center justify-center"
            >
              <View
                className={`h-9 w-9 items-center justify-center rounded-full border-[1.5px] ${
                  selected ? 'border-brown bg-brown' : 'border-brown/40'
                }`}
              >
                <Text className={`font-sans-semibold text-sm ${selected ? 'text-offwhite' : 'text-ink'}`}>
                  {n}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Text className="flex-1 pl-1 font-sans text-xs text-ink">{high}</Text>
      </View>
    </View>
  );
}
