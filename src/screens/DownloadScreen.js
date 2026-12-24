import { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RadiantLogo from '../components/RadiantLogo';
import useAppStore from '../store/useAppStore';
import { useStrings } from '../i18n';

export default function DownloadScreen({ navigation }) {
  const t = useStrings();
  const status = useAppStore((s) => s.meditationsStatus);
  const completed = useAppStore((s) => s.meditationsCompletedCount);
  const total = useAppStore((s) => s.meditationsTotalCount);
  const error = useAppStore((s) => s.meditationsError);
  const downloadMissingMeditations = useAppStore((s) => s.downloadMissingMeditations);
  const retryMeditationDownloads = useAppStore((s) => s.retryMeditationDownloads);

  // Auto-start when we land here with pending files.
  useEffect(() => {
    if (status === 'idle') {
      downloadMissingMeditations();
    }
  }, []);

  // Navigate to Home once everything is downloaded.
  useEffect(() => {
    if (status === 'ready') {
      navigation.replace('Home');
    }
  }, [status]);

  const progressFraction = total > 0 ? completed / total : 0;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5E6D3' }}
      edges={['top', 'bottom']}
    >
      <View className="flex-1 items-center justify-center px-8">
        <RadiantLogo size={120} />

        <View className="items-center mt-6">
          <Text
            style={{ fontFamily: 'DMSerifDisplay_400Regular' }}
            className="text-brown text-[28px] text-center"
          >
            JHANNA
          </Text>
          <Text
            style={{ fontFamily: 'DMSans_400Regular' }}
            className="text-brown text-[11px] opacity-50 tracking-[3px] uppercase mt-1"
          >
            {t.splash.tagline}
          </Text>
        </View>

        <View className="items-center mt-12 w-full">
          <Text
            style={{ fontFamily: 'DMSans_400Regular' }}
            className="text-brown text-[17px] text-center"
          >
            {t.download.title}
          </Text>
          <Text
            style={{ fontFamily: 'DMSans_400Regular' }}
            className="text-brown opacity-60 text-[13px] text-center mt-1"
          >
            {t.download.once}
          </Text>

          {status === 'failed' ? (
            <View className="items-center mt-6 w-full">
              <Text
                style={{ fontFamily: 'DMSans_400Regular' }}
                className="text-brown text-[13px] text-center mb-4"
                testID="download-error-text"
              >
                {t.download.errors[error ?? 'some']}
              </Text>
              <Pressable
                onPress={retryMeditationDownloads}
                className="bg-terracotta rounded-2xl px-8 py-3"
                testID="retry-button"
              >
                <Text
                  style={{ fontFamily: 'DMSans_600SemiBold' }}
                  className="text-white text-[15px]"
                >
                  {t.download.retry}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="items-center mt-6 w-full">
              <Text
                style={{ fontFamily: 'DMSans_500Medium' }}
                className="text-brown text-[13px] mb-3"
                testID="download-progress-text"
              >
                {t.download.progress(completed, total > 0 ? total : '—')}
              </Text>
              <View
                className="w-full h-1.5 bg-sand rounded-full overflow-hidden"
                testID="progress-bar-track"
              >
                <View
                  className="h-full bg-terracotta rounded-full"
                  style={{ width: `${Math.round(progressFraction * 100)}%` }}
                  testID="progress-bar-fill"
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
