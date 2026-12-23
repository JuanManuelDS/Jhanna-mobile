import { View, Text } from 'react-native';

export default function StatsCard({ title, children, className = '', testID }) {
  return (
    <View
      testID={testID}
      className={`rounded-[20px] border border-sand/30 bg-offwhite/80 p-[18px] ${className}`}
    >
      {title ? (
        <Text accessibilityRole="header" className="font-serif text-xl text-brown">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
