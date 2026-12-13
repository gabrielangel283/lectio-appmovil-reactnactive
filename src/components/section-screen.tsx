import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmLogoutModal } from '@/components/confirm-logout-modal';
import { SectionWordmark } from '@/components/section-wordmark';
import { useTheme } from '@/hooks/use-theme';

type SectionScreenProps = {
  title: string;
  children?: ReactNode;
};

const menuIcons = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  export: { ios: 'square.and.arrow.down', android: 'download', web: 'download' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
} as const;

function SectionMenuAction({ label, icon, onPress, destructive = false }: {
  label: string;
  icon: SymbolViewProps['name'];
  onPress: () => void;
  destructive?: boolean;
}) {
  const colors = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.backgroundSelected }]}>
      <View style={[styles.menuIcon, { backgroundColor: destructive ? colors.field : colors.backgroundSelected }]}>
        <SymbolView name={icon} size={20} tintColor={destructive ? colors.error : colors.accent} aria-hidden />
      </View>
      <Text style={[styles.menuLabel, { color: destructive ? colors.error : colors.text }]}>{label}</Text>
      {!destructive && <SymbolView name={menuIcons.next} size={17} tintColor={colors.textSecondary} aria-hidden />}
    </Pressable>
  );
}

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
        <SectionWordmark />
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
            <SectionMenuAction
              label="Agregar libro"
              icon={menuIcons.add}
              onPress={() => {
                setMenuOpen(false);
                router.push('/biblioteca/agregar');
              }}
            />
            <SectionMenuAction
              label="Exportar apuntes"
              icon={menuIcons.export}
              onPress={() => {
                setMenuOpen(false);
                router.push('/exportar-apuntes');
              }}
            />
            <View style={[styles.menuDivider, { backgroundColor: colors.border }]} aria-hidden />
            <SectionMenuAction
              label="Cerrar sesión"
              icon={menuIcons.logout}
              destructive
              onPress={() => {
                setMenuOpen(false);
                setShowLogout(true);
              }}
            />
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
  toolbar: { width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 8, zIndex: 2 },
  trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 14 },
  menu: { position: 'absolute', top: '100%', right: 24, width: 260, maxWidth: '85%', padding: 8, gap: 2, borderWidth: 1, borderRadius: 20, boxShadow: '0px 12px 30px rgba(7, 28, 55, 0.22)' },
  menuItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 12 },
  menuIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  menuDivider: { height: StyleSheet.hairlineWidth, marginVertical: 4, marginHorizontal: 8 },
  dismissMenu: { ...StyleSheet.absoluteFill, zIndex: 1, backgroundColor: 'rgba(7, 28, 55, 0.13)' },
  title: {
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 28,
  },
});
