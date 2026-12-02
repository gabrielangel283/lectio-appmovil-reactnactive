import { focusManager, onlineManager, QueryClientProvider } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { type PropsWithChildren, useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { queryClient } from './query-client';

export function ApiProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    let disposed = false;
    let receivedNetworkEvent = false;

    if (AppState.currentState !== null) {
      focusManager.setFocused(AppState.currentState === 'active');
    }

    const appSubscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
    });
    const updateOnline = (state: Network.NetworkState) => {
      if (typeof state.isConnected === 'boolean') {
        onlineManager.setOnline(state.isConnected);
      }
    };
    const networkSubscription = Network.addNetworkStateListener((state) => {
      receivedNetworkEvent = true;
      updateOnline(state);
    });

    // A newer event takes precedence over the asynchronous initial snapshot.
    Network.getNetworkStateAsync()
      .then((state) => {
        if (!disposed && !receivedNetworkEvent) {
          updateOnline(state);
        }
      })
      .catch(() => {
        // Keep the current status if the platform cannot read connectivity.
      });

    return () => {
      disposed = true;
      appSubscription.remove();
      networkSubscription.remove();
      focusManager.setFocused(undefined);
    };
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
