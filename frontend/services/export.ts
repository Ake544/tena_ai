import api from './api';
import type { GlucoseUnit } from '../constants/glucoseUnits';

export const exportService = {
  async generatePdf(days: number = 90, unit: GlucoseUnit = 'mg/dL'): Promise<string> {
    const res = await api.post(`/export/pdf?days=${days}&unit=${encodeURIComponent(unit)}`);
    return res.data.url;
  },
};
