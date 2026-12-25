import api from './api';
import type { VitalMeasurements } from '../constants/vitals';

export interface VitalSign extends VitalMeasurements {
  id: string;
  measured_at: string;
  created_at: string;
}

export interface VitalPayload extends VitalMeasurements {
  measured_at?: string;
}

export type VitalListEntry =
  | ({ kind: 'server' } & VitalSign)
  | ({ kind: 'pending'; localId: number } & VitalMeasurements & { id: string; measured_at: string });

export const vitalService = {
  async log(data: VitalPayload): Promise<VitalSign> {
    const res = await api.post('/vitals/log', data);
    return res.data;
  },

  async history(days: number = 30): Promise<VitalSign[]> {
    const res = await api.get(`/vitals/history?days=${days}`);
    return res.data;
  },

  async update(id: string, data: Partial<VitalPayload>): Promise<VitalSign> {
    const res = await api.put(`/vitals/${id}`, data);
    return res.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/vitals/${id}`);
  },
};
