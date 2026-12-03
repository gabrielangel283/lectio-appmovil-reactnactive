import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mainSections } from '@/constants/main-sections';
import { useTheme } from '@/hooks/use-theme';

export const unstable_settings = {
  anchor: 'inicio',
};

export default function MainTabsLayout() {
  const insets = useSafeAreaInsets();
  const colors = useTheme();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 72 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: colors.backgroundElement,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, fontWeight: '600', flexShrink: 0 },
        sceneStyle: { backgroundColor: colors.background },
      }}>

      {Object.entries(mainSections).map(([name, section]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: section.title,
            tabBarAccessibilityLabel: section.title,
            tabBarIcon: ({ color, size }) => (
              <SymbolView name={section.icon} size={size} tintColor={color} />
            ),
          }}
        />
      ))}

    </Tabs>
  );
}
