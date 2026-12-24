import { View, Text, Pressable } from 'react-native';
import { RATING_MAX, RATING_VALUES } from '../utils/ratings';

// Tapping the selected value again clears it.
export default function RatingRow({ question, low, high, value, onChange }) {
  return (
    <View>
      <Text className="text-center font-sans-medium text-[15px] text-ink">{question}</Text>
      <View className="-mx-2 flex-row">
        {RATING_VALUES.map((n) => {
          const selected = n === value;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(selected ? null : n)}
              accessibilityRole="button"
              accessibilityLabel={`${question} ${n} of ${RATING_MAX}`}
              accessibilityState={{ selected }}
              className="h-12 flex-1 items-center justify-center px-0.5"
            >
              <View
                className={`aspect-square w-full max-w-[36px] items-center justify-center rounded-full border-[1.5px] ${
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
      </View>
      <View className="flex-row justify-between">
        <Text className="font-sans text-xs text-ink">{low}</Text>
        <Text className="font-sans text-xs text-ink">{high}</Text>
      </View>
    </View>
  );
}
