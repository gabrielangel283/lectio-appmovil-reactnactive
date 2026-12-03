import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lectiioColors } from '@/constants/lectiio';
import { mainSections } from '@/constants/main-sections';

export const unstable_settings = {
  anchor: 'inicio',
};

export default function MainTabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: lectiioColors.blue,
        tabBarInactiveTintColor: lectiioColors.secondary,
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 72 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: lectiioColors.white,
          borderTopColor: lectiioColors.line,
        },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, fontWeight: '600', flexShrink: 0 },
        sceneStyle: { backgroundColor: lectiioColors.canvas },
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
