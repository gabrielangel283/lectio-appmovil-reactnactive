import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { lectiioColors } from '@/constants/lectiio';

type SectionScreenProps = {
  title: string;
  description: string;
  icon: SymbolViewProps['name'];
};

export function SectionScreen({ title, description, icon }: SectionScreenProps) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>Lectiio</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <View style={styles.placeholder}>
          <View style={styles.icon}>
            <SymbolView name={icon} size={32} tintColor={lectiioColors.blue} />
          </View>
          <Text style={styles.description}>{description}</Text>
          <Text style={styles.caption}>Próximamente</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: lectiioColors.canvas,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 24,
  },
  brand: {
    color: lectiioColors.blue,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  title: {
    color: lectiioColors.navy,
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 28,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 240,
    padding: 24,
    gap: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: lectiioColors.line,
    backgroundColor: lectiioColors.white,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: lectiioColors.ice,
  },
  description: {
    color: lectiioColors.navy,
    fontSize: 17,
    lineHeight: 25,
    textAlign: 'center',
  },
  caption: {
    color: lectiioColors.secondary,
    fontSize: 14,
  },
});
