import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ScreenHeader({ title, onBack, children }) {
  return (
    <View className="flex-row items-center pb-5 pt-10">
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back"
        className="h-11 w-11 items-center justify-center rounded-xl bg-brown/10"
      >
        <MaterialCommunityIcons name="arrow-left" size={20} color="#A0654A" />
      </Pressable>
      <Text accessibilityRole="header" className="ml-3 flex-1 font-serif text-[22px] text-brown">
        {title}
      </Text>
      {children}
    </View>
  );
}
