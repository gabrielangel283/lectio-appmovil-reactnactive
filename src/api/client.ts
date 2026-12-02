import { create } from 'axios';

import { apiConfig } from './config';

export const apiClient = create({
  ...apiConfig,
  headers: { Accept: 'application/json' },
});

// Validate lazily so screens that do not query the API still work without an env file.
apiClient.interceptors.request.use((config) => {
  if (!config.baseURL) {
    throw new Error('Configura EXPO_PUBLIC_API_URL en .env.local incluyendo /api/v1.');
  }

  return config;
});
