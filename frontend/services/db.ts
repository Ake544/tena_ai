import * as SQLite from 'expo-sqlite';
import type { VitalMeasurements } from '../constants/vitals';

let db: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync('tenachin.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pending_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        value REAL NOT NULL,
        reading_type TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        symptoms TEXT,
        synced INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS pending_vitals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        measured_at TEXT NOT NULL,
        systolic INTEGER,
        diastolic INTEGER,
        heart_rate INTEGER,
        temperature_c REAL,
        respiratory_rate INTEGER,
        spo2 INTEGER,
        synced INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS cache (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }
  return db;
}

export interface LocalLog {
  id?: number;
  value: number;
  reading_type: string;
  timestamp: string;
  symptoms: string | null;
  synced: boolean;
}

export interface LocalVital extends VitalMeasurements {
  id?: number;
  measured_at: string;
  synced: boolean;
}

function mapVitalRow(r: any): LocalVital {
  return {
    id: r.id,
    measured_at: r.measured_at,
    systolic: r.systolic ?? null,
    diastolic: r.diastolic ?? null,
    heart_rate: r.heart_rate ?? null,
    temperature_c: r.temperature_c ?? null,
    respiratory_rate: r.respiratory_rate ?? null,
    spo2: r.spo2 ?? null,
    synced: !!r.synced,
  };
}

export const dbService = {
  async saveLog(log: Omit<LocalLog, 'id' | 'synced'> & { synced?: boolean }): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      'INSERT INTO pending_logs (value, reading_type, timestamp, symptoms, synced) VALUES (?, ?, ?, ?, ?)',
      [log.value, log.reading_type, log.timestamp, log.symptoms, log.synced ? 1 : 0]
    );
  },

  async getPendingLogs(): Promise<LocalLog[]> {
    const database = await getDb();
    const rows = await database.getAllAsync<any>(
      'SELECT * FROM pending_logs WHERE synced = 0 ORDER BY id ASC'
    );
    return rows.map((r: any) => ({
      id: r.id,
      value: r.value,
      reading_type: r.reading_type,
      timestamp: r.timestamp,
      symptoms: r.symptoms,
      synced: !!r.synced,
    }));
  },

  async markSynced(id: number): Promise<void> {
    const database = await getDb();
    await database.runAsync('UPDATE pending_logs SET synced = 1 WHERE id = ?', [id]);
  },

  async clearSynced(): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM pending_logs WHERE synced = 1');
  },

  async cacheSet(key: string, value: string): Promise<void> {
    const database = await getDb();
    await database.runAsync('INSERT OR REPLACE INTO cache (key, value) VALUES (?, ?)', [key, value]);
  },

  async cacheGet(key: string): Promise<string | null> {
    const database = await getDb();
    const row = await database.getFirstAsync<any>('SELECT value FROM cache WHERE key = ?', [key]);
    return row?.value ?? null;
  },

  async clearAllLogs(): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM pending_logs');
  },

  async getAllLogs(): Promise<LocalLog[]> {
    const database = await getDb();
    const rows = await database.getAllAsync<any>('SELECT * FROM pending_logs ORDER BY id ASC');
    return rows.map((r: any) => ({
      id: r.id,
      value: r.value,
      reading_type: r.reading_type,
      timestamp: r.timestamp,
      symptoms: r.symptoms,
      synced: !!r.synced,
    }));
  },

  async getTodayLocalReadings(): Promise<LocalLog[]> {
    const database = await getDb();
    const today = new Date().toISOString().split('T')[0];
    const rows = await database.getAllAsync<any>(
      "SELECT * FROM pending_logs WHERE timestamp LIKE ? ORDER BY id ASC",
      [`${today}%`]
    );
    return rows.map((r: any) => ({
      id: r.id,
      value: r.value,
      reading_type: r.reading_type,
      timestamp: r.timestamp,
      symptoms: r.symptoms,
      synced: !!r.synced,
    }));
  },

  async saveVital(vital: Omit<LocalVital, 'id' | 'synced'> & { synced?: boolean }): Promise<number> {
    const database = await getDb();
    const result = await database.runAsync(
      'INSERT INTO pending_vitals (measured_at, systolic, diastolic, heart_rate, temperature_c, respiratory_rate, spo2, synced) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        vital.measured_at,
        vital.systolic,
        vital.diastolic,
        vital.heart_rate,
        vital.temperature_c,
        vital.respiratory_rate,
        vital.spo2,
        vital.synced ? 1 : 0,
      ]
    );
    return Number(result.lastInsertRowId ?? 0);
  },

  async getPendingVitals(): Promise<LocalVital[]> {
    const database = await getDb();
    const rows = await database.getAllAsync<any>(
      'SELECT * FROM pending_vitals WHERE synced = 0 ORDER BY id ASC'
    );
    return rows.map(mapVitalRow);
  },

  async markVitalSynced(id: number): Promise<void> {
    const database = await getDb();
    await database.runAsync('UPDATE pending_vitals SET synced = 1 WHERE id = ?', [id]);
  },

  async clearSyncedVitals(): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM pending_vitals WHERE synced = 1');
  },

  async updatePendingVital(id: number, updates: VitalMeasurements): Promise<void> {
    const database = await getDb();
    await database.runAsync(
      'UPDATE pending_vitals SET systolic = ?, diastolic = ?, heart_rate = ?, temperature_c = ?, respiratory_rate = ?, spo2 = ? WHERE id = ? AND synced = 0',
      [
        updates.systolic,
        updates.diastolic,
        updates.heart_rate,
        updates.temperature_c,
        updates.respiratory_rate,
        updates.spo2,
        id,
      ]
    );
  },

  async deletePendingVital(id: number): Promise<void> {
    const database = await getDb();
    await database.runAsync('DELETE FROM pending_vitals WHERE id = ?', [id]);
  },
};
