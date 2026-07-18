import { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Rect } from 'react-native-svg';
import useAppStore from '../store/useAppStore';

function RadiantLogo({ size = 120 }) {
  const cx = size / 2;
  const cy = size / 2;
  const color = '#A0654A';
  const rayCount = 36;
  const innerR = size * 0.26;
  const outerR = size * 0.47;
  const barW = size * 0.34;
  const barH = size * 0.078;
  const barGap = size * 0.055;
  const barR = barH / 2;

  const rays = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(angle) * innerR;
    const y1 = cy + Math.sin(angle) * innerR;
    const x2 = cx + Math.cos(angle) * outerR;
    const y2 = cy + Math.sin(angle) * outerR;
    const sw = i % 3 === 0 ? 2.8 : i % 2 === 0 ? 2 : 1.3;
    rays.push(
      <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={color} strokeWidth={sw} strokeLinecap="round" />
    );
  }

  return (
    <Svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {rays}
      <Rect x={cx - barW / 2} y={cy - barGap - barH}
        width={barW} height={barH} rx={barR} fill={color} />
      <Rect x={cx - barW / 2} y={cy + barGap}
        width={barW} height={barH} rx={barR} fill={color} />
    </Svg>
  );
}

export default function DownloadScreen({ navigation }) {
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
            Meditation Timer
          </Text>
        </View>

        <View className="items-center mt-12 w-full">
          <Text
            style={{ fontFamily: 'DMSans_400Regular' }}
            className="text-brown text-[17px] text-center"
          >
            Preparing your meditations…
          </Text>
          <Text
            style={{ fontFamily: 'DMSans_400Regular' }}
            className="text-brown opacity-60 text-[13px] text-center mt-1"
          >
            This only happens once.
          </Text>

          {status === 'failed' ? (
            <View className="items-center mt-6 w-full">
              <Text
                style={{ fontFamily: 'DMSans_400Regular' }}
                className="text-brown text-[13px] text-center mb-4"
                testID="download-error-text"
              >
                {error ?? "Couldn't download some meditations"}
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
                  Retry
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
                {completed} of {total > 0 ? total : '—'}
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
