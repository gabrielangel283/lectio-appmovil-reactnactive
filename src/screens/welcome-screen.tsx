import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReadingBook } from '@/components/reading-book';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { useColorScheme } from '@/hooks/use-color-scheme';

function openLogin() {
  router.replace('/login');
}

export default function WelcomeScreen() {
  const isDark = useColorScheme() === 'dark';

  return (
    <SafeAreaView style={[styles.screen, isDark ? styles.darkGradient : lectiioStyles.blueGradient]}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.topCircle} />
      <View pointerEvents="none" style={styles.bottomCircle} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View pointerEvents="none" style={styles.illustration}>
            <View style={styles.outerRing} />
            <View style={styles.innerRing} />
            <View style={[styles.sparkle, styles.upperSparkle]} />
            <View style={[styles.sparkle, styles.lowerSparkle]} />
            <ReadingBook animate onOpened={openLogin} />
          </View>

          <Text accessibilityRole="header" style={[lectiioStyles.wordmark, styles.title]}>
            Lectiio
          </Text>
          <Text style={styles.subtitle}>Tu próxima lectura empieza aquí</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  darkGradient: {
    backgroundColor: '#161F2D',
    backgroundImage: 'linear-gradient(155deg, #222E40 20%, #153D6B 67%, #161F2D 100%)',
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 448,
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  hero: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illustration: {
    width: 232,
    height: 222,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: 'rgba(215, 240, 255, 0.15)',
  },
  innerRing: {
    position: 'absolute',
    width: 174,
    height: 174,
    borderRadius: 87,
    borderWidth: 1,
    borderColor: 'rgba(215, 240, 255, 0.22)',
    backgroundColor: 'rgba(181, 227, 255, 0.08)',
  },
  sparkle: {
    position: 'absolute',
    borderRadius: 3,
    backgroundColor: lectiioColors.ice,
    transform: [{ rotate: '45deg' }],
  },
  upperSparkle: {
    top: 20,
    right: 38,
    width: 11,
    height: 11,
  },
  lowerSparkle: {
    bottom: 42,
    left: 24,
    width: 6,
    height: 6,
    opacity: 0.65,
  },
  topCircle: {
    position: 'absolute',
    top: -192,
    right: -120,
    width: 400,
    height: 400,
    borderRadius: 200,
    borderWidth: 1,
    borderColor: 'rgba(215, 240, 255, 0.13)',
    backgroundColor: 'rgba(215, 240, 255, 0.035)',
  },
  bottomCircle: {
    position: 'absolute',
    bottom: -244,
    left: -176,
    width: 468,
    height: 468,
    borderRadius: 234,
    borderWidth: 1,
    borderColor: 'rgba(215, 240, 255, 0.11)',
    backgroundColor: 'rgba(215, 240, 255, 0.04)',
  },
  title: {
    fontSize: 68,
    letterSpacing: -2.7,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    color: lectiioColors.ice,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '500',
    textAlign: 'center',
  },
});
