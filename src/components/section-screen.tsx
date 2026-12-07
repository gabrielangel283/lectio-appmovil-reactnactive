import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmLogoutModal } from '@/components/confirm-logout-modal';
import { lectiioStyles } from '@/constants/lectiio';
import { useTheme } from '@/hooks/use-theme';

type SectionScreenProps = {
  title: string;
  children?: ReactNode;
};

export function SectionScreen({ title, children }: SectionScreenProps) {
  const colors = useTheme();
  const focused = useIsFocused();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const surface = { backgroundColor: colors.backgroundElement, borderColor: colors.border };

  useFocusEffect(useCallback(() => () => setMenuOpen(false), []));

  useEffect(() => {
    if (!menuOpen) return;
    if (Platform.OS === 'web') {
      function closeOnEscape(event: KeyboardEvent) {
        if (event.key === 'Escape') setMenuOpen(false);
      }
      document.addEventListener('keydown', closeOnEscape);
      return () => document.removeEventListener('keydown', closeOnEscape);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenuOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [menuOpen]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View aria-hidden={!focused} importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'} style={[styles.toolbar, { backgroundColor: colors.background }]}>
        <Text style={[lectiioStyles.wordmark, styles.brand, { color: colors.accent }]}>Lectio</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Más opciones"
          accessibilityState={{ expanded: menuOpen }}
          aria-expanded={menuOpen}
          disabled={!focused}
          onPress={() => setMenuOpen((open) => !open)}
          style={({ pressed }) => [styles.trigger, surface, (pressed || menuOpen) && { backgroundColor: colors.backgroundSelected, borderColor: colors.accent }]}>
          <SymbolView name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={23} tintColor={colors.accent} aria-hidden />
        </Pressable>
        {menuOpen && (
          <View style={[styles.menu, surface]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                router.push('/exportar-apuntes');
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.backgroundSelected }]}>
              <SymbolView name={{ ios: 'square.and.arrow.down', android: 'download', web: 'download' }} size={20} tintColor={colors.accent} aria-hidden />
              <Text style={[styles.menuLabel, { color: colors.text }]}>Exportar apuntes</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                setShowLogout(true);
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.backgroundSelected }]}>
              <SymbolView name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} size={20} tintColor={colors.error} aria-hidden />
              <Text style={[styles.menuLabel, { color: colors.error }]}>Cerrar sesión</Text>
            </Pressable>
          </View>
        )}
      </View>
      <ScrollView contentContainerStyle={styles.content} aria-hidden={menuOpen} importantForAccessibility={menuOpen ? 'no-hide-descendants' : 'auto'}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>

        {children}
      </ScrollView>
      {menuOpen && <Pressable accessible={false} aria-hidden importantForAccessibility="no" onPress={() => setMenuOpen(false)} style={styles.dismissMenu} />}
      {showLogout && <ConfirmLogoutModal onClose={() => setShowLogout(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
  },
  brand: {
    flexShrink: 1,
    fontSize: 32,
    letterSpacing: -0.8,
  },
  toolbar: { width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 8, zIndex: 2 },
  trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 14 },
  menu: { position: 'absolute', top: '100%', right: 24, width: 224, maxWidth: '85%', padding: 6, borderWidth: 1, borderRadius: 16, boxShadow: '0px 8px 24px rgba(7, 28, 55, 0.20)' },
  menuItem: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10 },
  menuLabel: { flexShrink: 1, fontSize: 15, fontWeight: '700' },
  dismissMenu: { ...StyleSheet.absoluteFill, zIndex: 1 },
  title: {
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 28,
  },
});
