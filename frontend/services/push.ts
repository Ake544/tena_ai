import { Platform, Alert, Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import api from './api';

const DEVICE_ID_KEY = 'tenachin_device_id';

let navigationRef: { navigate: (uri: string) => void } | null = null;

export function setNavigationRef(ref: { navigate: (uri: string) => void } | null) {
  navigationRef = ref;
}

async function getDeviceId(): Promise<string> {
  let id = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (!id) {
    id = 'device_' + Math.random().toString(36).substring(2, 15);
    await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
  }
  return id;
}

let retryTimeout: ReturnType<typeof setTimeout> | null = null;

function handleNotificationResponse(data: { screen?: string; [key: string]: unknown }) {
  if (!navigationRef) return;
  const screen = data.screen;
  if (screen === 'log') {
    navigationRef.navigate('/(tabs)/log');
  } else if (screen === 'medications') {
    navigationRef.navigate('/(tabs)/medications');
  } else if (screen === 'appointments') {
    navigationRef.navigate('/(tabs)/appointments');
  } else if (screen === 'tips') {
    navigationRef.navigate('/(tabs)/tips');
  } else if (screen) {
    navigationRef.navigate(`/${screen}`);
  }
}

export const pushService = {
  async register(): Promise<{ token: string; deviceId: string } | null> {
    try {
      let isDevice: boolean;
      try {
        const expoDevice = await import('expo-device');
        isDevice = expoDevice.isDevice;
      } catch {
        console.log('Push: expo-device not available (Expo Go?)');
        return null;
      }

      if (!isDevice) {
        console.log('Push: not a physical device');
        return null;
      }

      let Notifications: typeof import('expo-notifications');
      try {
        Notifications = await import('expo-notifications');
      } catch {
        console.log('Push: expo-notifications not available');
        return null;
      }

      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      Notifications.addNotificationReceivedListener((notification) => {
        console.log('Push: notification received', notification.request.content);
      });

      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as { screen?: string } | undefined;
        handleNotificationResponse(data || {});
      });

      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing === 'denied') {
        Alert.alert(
          'Notifications disabled',
          'Please enable notifications in your device settings to receive medication and appointment reminders.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ],
        );
        return null;
      }
      if (existing !== 'granted') {
        const wantsEnable = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Stay on track with Tenachin AI',
            "We'll send you gentle reminders for medications, glucose checks, and appointments. You can change this anytime in Settings.",
            [
              { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Enable', onPress: () => resolve(true) },
            ],
          );
        });
        if (!wantsEnable) {
          return null;
        }
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        console.log('Push: permission denied');
        return null;
      }

      const projectId = Constants.expoConfig?.extra?.eas?.projectId;
      const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
      const deviceId = await getDeviceId();

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
        });
      }

      console.log('Push: registered', tokenData.data);

      if (retryTimeout) {
        clearTimeout(retryTimeout);
        retryTimeout = null;
      }

      return { token: tokenData.data, deviceId };
    } catch (err) {
      console.log('Push registration deferred, will retry:', err);
      retryTimeout = setTimeout(() => { pushService.register(); }, 30000);
      return null;
    }
  },

  async sendTokenToBackend(token: string, deviceId?: string): Promise<void> {
    try {
      await api.put('/patient/push-token', { push_token: token, device_id: deviceId || null });
      console.log('Push token sent to backend');
    } catch (err) {
      console.log('Failed to send push token:', err);
    }
  },

  async unregister(): Promise<void> {
    try {
      const deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);
      await api.post('/patient/push-token/deactivate', { device_id: deviceId || null });
      console.log('Push token deactivated');
    } catch (err) {
      console.log('Failed to deactivate push token:', err);
    }
  },
};
