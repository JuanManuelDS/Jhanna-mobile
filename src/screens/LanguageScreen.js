import { ScrollView, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LanguageOptions from '../components/LanguageOptions';
import RadiantLogo from '../components/RadiantLogo';
import SheetButton from '../components/SheetButton';
import { setLanguage, useLanguage, useStrings } from '../i18n';
import useAppStore from '../store/useAppStore';

// Shown once, until a language has been chosen. It starts on the phone's.
export default function LanguageScreen({ navigation }) {
  const t = useStrings();
  const language = useLanguage();
  const meditationsReady = useAppStore((s) => s.meditationsReady);

  const handleContinue = () => {
    // Also when nothing was tapped, so that it doesn't ask again.
    setLanguage(language);
    navigation.replace(meditationsReady ? 'Home' : 'Download');
  };

  return (
    <SafeAreaView className="flex-1 bg-cream" edges={['top', 'bottom']}>
      {/* Scrolls only where it does not fit: a small phone, or large letters. */}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          paddingHorizontal: 28,
          paddingTop: 40,
          paddingBottom: 24,
        }}
        bounces={false}
      >
        <RadiantLogo size={112} />
        <Text className="mt-3.5 font-serif text-[26px] tracking-[2px] text-brown">JHANNA</Text>

        <View className="w-full grow items-center justify-center py-6">
          <Text
            accessibilityRole="header"
            className="text-center font-serif text-[30px] leading-[36px] text-brown"
          >
            {t.language.choose}
          </Text>
          <Text className="mb-7 mt-1.5 text-center font-sans text-[15px] text-ink">
            {t.language.chooseInOther}
          </Text>
          <LanguageOptions />
        </View>

        <View className="w-full flex-row">
          <SheetButton label={t.language.continue} primary onPress={handleContinue} />
        </View>
        <Text className="mt-3.5 text-center font-sans text-[13px] leading-[18px] text-ink">
          {t.language.later}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
