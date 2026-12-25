import * as Network from 'expo-network';
import { dbService } from './db';
import { patientService } from './patient';
import { vitalService } from './vital';

export const syncService = {
  async isOnline(): Promise<boolean> {
    try {
      const state = await Network.getNetworkStateAsync();
      return !!(state.isConnected && state.isInternetReachable !== false);
    } catch {
      return true;
    }
  },

  listen(callback: (isOnline: boolean) => void): () => void {
    const subscription = Network.addNetworkStateListener((state) => {
      callback(!!(state.isConnected && state.isInternetReachable !== false));
    });
    return () => subscription.remove();
  },

  async syncPending(): Promise<{ synced: number; failed: number }> {
    const online = await this.isOnline();
    if (!online) return { synced: 0, failed: 0 };

    const pendingLogs = await dbService.getPendingLogs();
    const pendingVitals = await dbService.getPendingVitals();
    let synced = 0;
    let failed = 0;

    for (const log of pendingLogs) {
      try {
        await patientService.logReading({
          value: log.value,
          reading_type: log.reading_type,
          timestamp: log.timestamp,
          symptoms: log.symptoms || undefined,
        });
        if (log.id) await dbService.markSynced(log.id);
        synced++;
      } catch {
        failed++;
      }
    }

    for (const vital of pendingVitals) {
      try {
        await vitalService.log({
          measured_at: vital.measured_at,
          systolic: vital.systolic,
          diastolic: vital.diastolic,
          heart_rate: vital.heart_rate,
          temperature_c: vital.temperature_c,
          respiratory_rate: vital.respiratory_rate,
          spo2: vital.spo2,
        });
        if (vital.id) await dbService.markVitalSynced(vital.id);
        synced++;
      } catch {
        failed++;
      }
    }

    if (failed === 0 && (pendingLogs.length > 0 || pendingVitals.length > 0)) {
      await dbService.clearSynced();
      await dbService.clearSyncedVitals();
    }

    return { synced, failed };
  },
};
