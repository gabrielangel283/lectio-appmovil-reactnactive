export const apiConfig = {
  baseURL: process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') || undefined,
  timeout: 15_000,
};
