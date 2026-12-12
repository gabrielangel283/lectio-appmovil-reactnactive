import { StyleSheet, Text } from 'react-native';

import { lectiioStyles } from '@/constants/lectiio';
import { useTheme } from '@/hooks/use-theme';

export function SectionWordmark() {
  const colors = useTheme();
  return <Text style={[lectiioStyles.wordmark, styles.brand, { color: colors.accent }]}>Lectio</Text>;
}

const styles = StyleSheet.create({
  brand: { flexShrink: 1, fontSize: 32, letterSpacing: -0.8 },
});
