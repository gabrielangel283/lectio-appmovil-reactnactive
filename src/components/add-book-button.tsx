import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function LibraryAction({ label, onPress, disabled = false, secondary = false, icon }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  icon?: SymbolViewProps['name'];
}) {
  const colors = useTheme();
  const foreground = secondary ? colors.accent : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: secondary ? colors.backgroundElement : colors.button,
        borderColor: secondary ? colors.border : colors.button,
        opacity: disabled || pressed ? 0.65 : 1,
      }]}>
      {icon && <SymbolView name={icon} size={20} tintColor={foreground} aria-hidden />}
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export { LibraryAction as AddBookButton };

const styles = StyleSheet.create({
  button: { minHeight: 48, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  label: { flexShrink: 1, fontSize: 15, fontWeight: '700', textAlign: 'center' },
});
