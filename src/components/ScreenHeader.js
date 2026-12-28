import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStrings } from '../i18n';

export default function ScreenHeader({ title, onBack, children }) {
  const t = useStrings();
  // The app draws behind the status bar, whose height depends on the phone. Only
  // half of it is added, or the header sits too low under a tall one.
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="screen-header"
      className="flex-row items-center pb-5"
      style={{ paddingTop: 34 + insets.top / 2 }}
    >
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={t.common.back}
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
