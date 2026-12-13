import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function BookNoteAction({
  label, icon, onPress, tone = 'neutral', disabled = false,
}: {
  label: string;
  icon: SymbolViewProps['name'];
  onPress: () => void;
  tone?: 'primary' | 'neutral' | 'danger';
  disabled?: boolean;
}) {
  const colors = useTheme();
  const primary = tone === 'primary';
  const foreground = {
    primary: colors.backgroundElement,
    neutral: colors.accent,
    danger: colors.error,
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.target, (pressed || disabled) && styles.dimmed]}>
      <View style={[styles.pill, {
        backgroundColor: primary ? colors.accent : colors.backgroundElement,
        borderColor: primary ? colors.accent : colors.border,
      }]}>
        <SymbolView name={icon} size={16} tintColor={foreground} aria-hidden />
        <Text style={[styles.label, { color: foreground }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: 48, minWidth: 48, maxWidth: '100%', justifyContent: 'center' },
  pill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: 1,
  },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '700' },
  dimmed: { opacity: 0.65 },
});
