import { reactNative } from 'vitest-native';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [reactNative({ engine: 'native', platform: 'android' })],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
