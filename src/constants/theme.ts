/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import { Platform } from 'react-native';
import { lectiioColors } from './lectiio';

export const Colors = {
  light: {
    text: lectiioColors.navy,
    background: lectiioColors.canvas,
    backgroundElement: lectiioColors.white,
    backgroundSelected: lectiioColors.ice,
    textSecondary: lectiioColors.secondary,
    accent: lectiioColors.blue,
    border: lectiioColors.line,
    field: lectiioColors.field,
    fieldBorder: '#A2B8CD',
    error: '#B42318',
    button: '#0966CA',
    buttonGradient: 'linear-gradient(120deg, #0878D2 0%, #2255C9 100%)',
  },
  dark: {
    text: '#F1F6FF',
    background: '#161F2D',
    backgroundElement: '#222E40',
    backgroundSelected: '#293B55',
    textSecondary: '#B1C0D4',
    accent: '#65C5FF',
    border: '#34445B',
    field: '#192436',
    fieldBorder: '#596F89',
    error: '#FFB4AB',
    button: '#1976DF',
    buttonGradient: 'linear-gradient(120deg, #0878D2 0%, #2862DE 100%)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
