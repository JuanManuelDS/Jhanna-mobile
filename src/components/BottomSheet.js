import { Modal, View, Text, Pressable, ScrollView, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStrings } from '../i18n';

export default function BottomSheet({ title, onClose, children, footer }) {
  const t = useStrings();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: 'rgba(30,22,16,0.45)' }}
      >
        <Pressable
          className="min-h-[60px] flex-1"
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
