import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ScreenHeader({ title, onBack, children }) {
  // The app draws behind the status bar, whose height depends on the phone.
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="screen-header"
      className="flex-row items-center pb-5"
      style={{ paddingTop: insets.top + 28 }}
    >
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
