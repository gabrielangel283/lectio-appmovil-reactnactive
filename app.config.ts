import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function configureApp({ config }: ConfigContext): Partial<ExpoConfig> {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!iosClientId) return config;

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['@react-native-google-signin/google-signin', { iosUrlScheme: iosClientId.split('.').reverse().join('.') }],
    ],
  };
}
