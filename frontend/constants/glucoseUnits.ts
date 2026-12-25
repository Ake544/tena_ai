export type GlucoseUnit = 'mg/dL' | 'mmol/L';

export const MGDL_PER_MMOLL = 18.0182;

export const MIN_GLUCOSE_MGDL = 20;
export const MAX_GLUCOSE_MGDL = 600;

export function toDisplayGlucose(valueMgdl: number, unit: GlucoseUnit): number {
  if (unit === 'mmol/L') {
    return Math.round((valueMgdl / MGDL_PER_MMOLL) * 10) / 10;
  }
  return Math.round(valueMgdl);
}

export function toCanonicalMgdl(value: number, unit: GlucoseUnit): number {
  if (unit === 'mmol/L') {
    return Math.round(value * MGDL_PER_MMOLL);
  }
  return Math.round(value);
}

export function clampGlucoseMgdl(valueMgdl: number): number {
  return Math.min(MAX_GLUCOSE_MGDL, Math.max(MIN_GLUCOSE_MGDL, valueMgdl));
}

export function parseGlucoseInput(text: string, unit: GlucoseUnit): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const canonical = toCanonicalMgdl(Number(normalized), unit);
  if (canonical < MIN_GLUCOSE_MGDL || canonical > MAX_GLUCOSE_MGDL) return null;
  return canonical;
}

export function formatGlucose(valueMgdl: number | null | undefined, unit: GlucoseUnit): string {
  if (valueMgdl == null || Number.isNaN(Number(valueMgdl))) return '—';
  const display = toDisplayGlucose(Number(valueMgdl), unit);
  return unit === 'mmol/L' ? display.toFixed(1) : String(Math.round(display));
}

export function formatGlucoseRange(lowMgdl: number, highMgdl: number, unit: GlucoseUnit): string {
  return `${formatGlucose(lowMgdl, unit)}–${formatGlucose(highMgdl, unit)}`;
}

export function glucoseStep(unit: GlucoseUnit): number {
  return unit === 'mmol/L' ? 0.1 : 1;
}

export function getValueOptions(unit: GlucoseUnit): number[] {
  if (unit === 'mmol/L') {
    const min = toDisplayGlucose(MIN_GLUCOSE_MGDL, unit);
    const max = toDisplayGlucose(MAX_GLUCOSE_MGDL, unit);
    const count = Math.round((max - min) * 10) + 1;
    return Array.from({ length: count }, (_, i) => Math.round((min + i * 0.1) * 10) / 10);
  }
  return Array.from({ length: MAX_GLUCOSE_MGDL - MIN_GLUCOSE_MGDL + 1 }, (_, i) => MIN_GLUCOSE_MGDL + i);
}

const MGDL_SEQUENCE = /(\d+(?:\.\d+)?(?:\s*(?:,|–|—|-|\bto\b)\s*\d+(?:\.\d+)?)*)\s*mg\/dl/gi;

export function convertMgdlText(text: string | null | undefined, unit: GlucoseUnit): string {
  if (!text) return text ?? '';
  if (unit === 'mg/dL') return text;
  return text.replace(MGDL_SEQUENCE, (_match, numbers: string) => {
    const converted = numbers.replace(/\d+(?:\.\d+)?/g, (raw) => formatGlucose(Number(raw), unit));
    return `${converted} mmol/L`;
  });
}
