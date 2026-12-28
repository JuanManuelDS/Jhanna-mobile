import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LANGUAGES, setLanguage, useLanguage } from '../i18n';

// The app changes language as soon as one is tapped.
export default function LanguageOptions() {
  const language = useLanguage();
  return (
    <View className="w-full gap-3" accessibilityRole="radiogroup">
      {LANGUAGES.map(({ id, name }) => {
        const selected = id === language;
        return (
          <Pressable
            key={id}
            onPress={() => setLanguage(id)}
            accessibilityRole="radio"
            accessibilityLabel={name}
            accessibilityState={{ selected }}
            className="h-[68px] flex-row items-center justify-between rounded-[18px] border-[1.5px] px-[18px]"
            style={{
              borderColor: selected ? '#E8936A' : 'rgba(160,101,74,0.3)',
              backgroundColor: selected ? 'rgba(232,147,106,0.16)' : 'rgba(255,248,240,0.7)',
            }}
          >
            <Text className="font-sans-medium text-lg text-ink">{name}</Text>
            <View
              className={`h-[26px] w-[26px] items-center justify-center rounded-full border-[1.5px] ${
                selected ? 'border-terracotta bg-terracotta' : 'border-brown/40'
              }`}
            >
              {selected ? <MaterialCommunityIcons name="check" size={16} color="#FFF8F0" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
