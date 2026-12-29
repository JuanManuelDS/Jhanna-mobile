import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStrings } from '../i18n';

export default function BottomSheet({ title, onClose, children, footer }) {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  // The space above the sheet closes it. An iPhone has no back button, so there it must
  // reach below the clock and the camera, however tall the sheet is.
  const closeSpace = Platform.OS === 'ios' ? insets.top + 36 : 60;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: 'rgba(30,22,16,0.45)' }}
      >
        <Pressable
          className="flex-1"
          style={{ minHeight: closeSpace }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
        />
        <View
          className="shrink rounded-t-[24px] bg-cream px-5 pt-5"
          style={{ paddingBottom: Math.max(insets.bottom, 12) + 12 }}
        >
          <Text className="mb-3 font-serif text-[24px] leading-[28px] text-brown">{title}</Text>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ gap: 10 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          <View className="pt-4">{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
