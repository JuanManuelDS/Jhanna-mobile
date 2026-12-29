import { View, Text, Pressable } from 'react-native';

function StepButton({ symbol, label, disabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className="h-[34px] w-[34px] items-center justify-center rounded-[10px] border-[1.5px] border-sand/70"
      style={disabled ? { opacity: 0.35 } : null}
    >
      <Text className="font-sans text-base leading-none text-brown">{symbol}</Text>
    </Pressable>
  );
}

// `less` and `more` are { label, disabled, onPress }, and `children` the value between them.
export default function StepperRow({ label, detail, less, more, children }) {
  return (
    <View className="flex-row items-center justify-between rounded-2xl border border-sand/30 bg-offwhite/50 px-4 py-3">
      <View className="shrink">
        <Text className="font-sans-medium text-sm text-ink">{label}</Text>
        {detail ? <Text className="font-sans text-[13px] text-brown">{detail}</Text> : null}
      </View>
      <View className="flex-row items-center gap-3">
        <StepButton symbol="−" {...less} />
        <View className="h-12 w-[84px] items-center justify-center">{children}</View>
        <StepButton symbol="+" {...more} />
      </View>
    </View>
  );
}
