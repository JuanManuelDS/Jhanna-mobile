import { KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// A whole screen that shrinks above the keyboard, for screens with text fields.
export default function KeyboardScreen({ edges, children }) {
  return (
    <SafeAreaView className="flex-1 bg-cream" edges={edges}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
