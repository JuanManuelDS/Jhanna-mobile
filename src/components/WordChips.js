import { View, Text, Pressable } from 'react-native';
import { useStrings } from '../i18n';

function Chip({ label, position, selected, disabled, small, onPress }) {
  const t = useStrings();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={position ? t.log.ranked(label, position) : label}
      accessibilityState={{ selected, disabled }}
      className={`flex-row items-center rounded-full border-[1.5px] ${
        small ? 'min-h-[40px] px-3.5' : 'min-h-[44px] px-4'
      } ${selected ? 'border-brown bg-brown' : 'border-brown/40'}`}
      style={disabled ? { opacity: 0.45 } : null}
    >
      {position ? (
        <View className="-ml-1.5 mr-2 h-[22px] w-[22px] items-center justify-center rounded-full bg-offwhite">
          <Text className="font-sans-bold text-xs text-brown">{position}</Text>
        </View>
      ) : null}
      <Text
        className={`shrink font-sans-medium ${small ? 'text-[13px]' : 'text-sm'} ${
          selected ? 'text-offwhite' : 'text-ink'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// Words to tap. `ranked` numbers the chosen ones in the order of `chosen`, and
// `isDisabled(id)` fades the ones that can't be added.
export default function WordChips({
  ids,
  words,
  chosen,
  onPress,
  ranked = false,
  small = false,
  isDisabled = () => false,
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {ids.map((id) => {
        const index = chosen.indexOf(id);
        return (
          <Chip
            key={id}
            label={words[id]}
            selected={index >= 0}
            position={ranked && index >= 0 ? index + 1 : null}
            disabled={index < 0 && isDisabled(id)}
            small={small}
            onPress={() => onPress(id)}
          />
        );
      })}
    </View>
  );
}
