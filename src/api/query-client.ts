import { QueryClient } from '@tanstack/react-query';
import { isAxiosError, isCancel } from 'axios';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // 1 minute
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (failureCount >= 1 || !isAxiosError(error) || isCancel(error)) {
          return false;
        }

        return error.response
          ? error.response.status >= 500 && error.response.status < 600
          : Boolean(error.request);
      },
    },
    mutations: { retry: false },
  },
});
