import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// A whole scrolling screen with text fields, which stay in view above the keyboard.
// `footer` doesn't scroll. On Android the screen shrinks, and the field with the focus is
// scrolled to by itself. On iOS only `automaticallyAdjustKeyboardInsets` scrolls to it, and
// shrinking the screen too would leave the space twice.
export default function KeyboardScreen({ edges, contentContainerStyle, footer, children }) {
  return (
    <SafeAreaView className="flex-1 bg-cream" edges={edges}>
      <KeyboardAvoidingView
        behavior="padding"
        enabled={Platform.OS === 'android'}
        style={{ flex: 1 }}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={contentContainerStyle}
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets
          // Otherwise the first tap with the keyboard open only closes it, and a word
          // tapped then is not saved.
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
