import { requireOptionalNativeModule, type EventEmitter } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { PermissionsAndroid, Platform } from 'react-native';

type ReadingNotificationModule = EventEmitter<{ onOpenReadingTimer: () => void }> & {
  show(draftId: string, countdown: boolean, whenMs: number, pausedClock: string | null): Promise<boolean>;
  clear(): Promise<void>;
  consumeOpenRequest(): Promise<string | null>;
};

export const readingNotification = Platform.OS === 'android'
  ? requireOptionalNativeModule<ReadingNotificationModule>('LectioReadingNotification')
  : null;

const permissionRequestKey = 'reading_notification_permission_requested';

export function clearReadingNotification() {
  void readingNotification?.clear().catch(() => {});
}

export async function requestReadingNotificationPermission() {
  if (!readingNotification || Number(Platform.Version) < 33) return;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission) || await SecureStore.getItemAsync(permissionRequestKey)) return;
  await SecureStore.setItemAsync(permissionRequestKey, '1');
  await PermissionsAndroid.request(permission);
}
