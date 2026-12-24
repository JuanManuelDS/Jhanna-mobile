import { Text, View } from 'react-native';
import BottomSheet from './BottomSheet';
import LanguageOptions from './LanguageOptions';
import SheetButton from './SheetButton';
import { useStrings } from '../i18n';

export default function LanguageSheet({ onClose }) {
  const t = useStrings();
  return (
    <BottomSheet
      title={t.language.title}
      onClose={onClose}
      footer={
        <View className="flex-row">
          <SheetButton label={t.common.done} primary onPress={onClose} />
        </View>
      }
    >
      <LanguageOptions />
      {t.language.note ? (
        <Text className="font-sans text-[13px] leading-[18px] text-ink">{t.language.note}</Text>
      ) : null}
    </BottomSheet>
  );
}
