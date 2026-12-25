export type TemperatureUnit = '°C' | '°F';

export const TEMPERATURE_UNITS: TemperatureUnit[] = ['°C', '°F'];

export interface VitalMeasurements {
  systolic: number | null;
  diastolic: number | null;
  heart_rate: number | null;
  temperature_c: number | null;
  respiratory_rate: number | null;
  spo2: number | null;
}

export interface VitalFormState {
  systolic: string;
  diastolic: string;
  heartRate: string;
  temperature: string;
  respiratoryRate: string;
  spo2: string;
}

export type VitalField =
  | 'systolic'
  | 'diastolic'
  | 'heartRate'
  | 'temperature'
  | 'respiratoryRate'
  | 'spo2'
  | 'general';

export interface VitalFieldError {
  code: string;
  params?: Record<string, string | number>;
}

export type VitalErrors = Partial<Record<VitalField, VitalFieldError>>;

export interface VitalValidationResult {
  errors: VitalErrors;
  measurements: VitalMeasurements | null;
}

// Validation ranges stored in canonical units (°C for temperature).
export const VITAL_LIMITS = {
  systolic: { min: 50, max: 300 },
  diastolic: { min: 30, max: 200 },
  heart_rate: { min: 20, max: 250 },
  temperature_c: { min: 30, max: 45 },
  respiratory_rate: { min: 4, max: 80 },
  spo2: { min: 50, max: 100 },
} as const;

// Typical adult resting ranges used only as input hints, not alerts.
export const TYPICAL_TEMPERATURE_C = { low: 36.1, high: 37.2 };

export function toDisplayTemperature(valueC: number, unit: TemperatureUnit): number {
  const value = unit === '°F' ? (valueC * 9) / 5 + 32 : valueC;
  return Math.round(value * 10) / 10;
}

export function toCanonicalTemperatureC(value: number, unit: TemperatureUnit): number {
  const c = unit === '°F' ? ((value - 32) * 5) / 9 : value;
  return Math.round(c * 100) / 100;
}

export function formatTemperature(valueC: number | null | undefined, unit: TemperatureUnit): string {
  if (valueC == null || Number.isNaN(Number(valueC))) return '—';
  return toDisplayTemperature(Number(valueC), unit).toFixed(1);
}

export function formatTemperatureRange(unit: TemperatureUnit): string {
  return `${formatTemperature(TYPICAL_TEMPERATURE_C.low, unit)}–${formatTemperature(TYPICAL_TEMPERATURE_C.high, unit)} ${unit}`;
}

export function formatTemperatureInput(valueC: number | null | undefined, unit: TemperatureUnit): string {
  if (valueC == null || Number.isNaN(Number(valueC))) return '';
  return String(toDisplayTemperature(Number(valueC), unit));
}

export function convertTemperatureInput(raw: string, from: TemperatureUnit, to: TemperatureUnit): string {
  if (from === to) return raw;
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return raw;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return raw;
  const canonicalC = toCanonicalTemperatureC(parsed, from);
  return String(toDisplayTemperature(canonicalC, to));
}

export function getTemperatureLimits(unit: TemperatureUnit): { min: number; max: number } {
  if (unit === '°F') {
    return {
      min: toDisplayTemperature(VITAL_LIMITS.temperature_c.min, unit),
      max: toDisplayTemperature(VITAL_LIMITS.temperature_c.max, unit),
    };
  }
  return { min: VITAL_LIMITS.temperature_c.min, max: VITAL_LIMITS.temperature_c.max };
}

export function emptyVitalForm(): VitalFormState {
  return {
    systolic: '',
    diastolic: '',
    heartRate: '',
    temperature: '',
    respiratoryRate: '',
    spo2: '',
  };
}

export function vitalToForm(
  vital: Pick<VitalMeasurements, 'systolic' | 'diastolic' | 'heart_rate' | 'temperature_c' | 'respiratory_rate' | 'spo2'>,
  tempUnit: TemperatureUnit,
): VitalFormState {
  return {
    systolic: vital.systolic != null ? String(vital.systolic) : '',
    diastolic: vital.diastolic != null ? String(vital.diastolic) : '',
    heartRate: vital.heart_rate != null ? String(vital.heart_rate) : '',
    temperature: formatTemperatureInput(vital.temperature_c, tempUnit),
    respiratoryRate: vital.respiratory_rate != null ? String(vital.respiratory_rate) : '',
    spo2: vital.spo2 != null ? String(vital.spo2) : '',
  };
}

function parseRawNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  return Number(trimmed);
}

export function parseVitalForm(form: VitalFormState, tempUnit: TemperatureUnit): VitalValidationResult {
  const errors: VitalErrors = {};

  const parseIntegerField = (
    raw: string,
    field: VitalField,
    limits: { min: number; max: number },
    unitKey: string,
  ): number | null => {
    const parsed = parseRawNumber(raw);
    if (parsed === null) return null;
    if (!Number.isFinite(parsed)) {
      errors[field] = { code: 'invalidNumber' };
      return null;
    }
    if (!Number.isInteger(parsed)) {
      errors[field] = { code: 'wholeNumber' };
      return null;
    }
    if (parsed < limits.min || parsed > limits.max) {
      errors[field] = {
        code: 'outOfRange',
        params: { min: limits.min, max: limits.max, unitKey },
      };
      return null;
    }
    return parsed;
  };

  const systolic = parseIntegerField(form.systolic, 'systolic', VITAL_LIMITS.systolic, 'mmHg');
  const diastolic = parseIntegerField(form.diastolic, 'diastolic', VITAL_LIMITS.diastolic, 'mmHg');
  const heartRate = parseIntegerField(form.heartRate, 'heartRate', VITAL_LIMITS.heart_rate, 'bpm');
  const respiratoryRate = parseIntegerField(
    form.respiratoryRate,
    'respiratoryRate',
    VITAL_LIMITS.respiratory_rate,
    'breathsPerMin',
  );
  const spo2 = parseIntegerField(form.spo2, 'spo2', VITAL_LIMITS.spo2, 'percent');

  const rawTemp = parseRawNumber(form.temperature);
  let temperatureC: number | null = null;
  if (rawTemp !== null) {
    if (!Number.isFinite(rawTemp)) {
      errors.temperature = { code: 'invalidNumber' };
    } else {
      const limits = getTemperatureLimits(tempUnit);
      if (rawTemp < limits.min || rawTemp > limits.max) {
        errors.temperature = {
          code: 'outOfRange',
          params: { min: limits.min, max: limits.max, unit: tempUnit },
        };
      } else {
        temperatureC = toCanonicalTemperatureC(rawTemp, tempUnit);
      }
    }
  }

  const hasSystolic = form.systolic.trim() !== '';
  const hasDiastolic = form.diastolic.trim() !== '';
  if (!errors.systolic && !errors.diastolic) {
    if (hasSystolic && !hasDiastolic) {
      errors.diastolic = { code: 'bpPair' };
    } else if (!hasSystolic && hasDiastolic) {
      errors.systolic = { code: 'bpPair' };
    } else if (systolic !== null && diastolic !== null && systolic <= diastolic) {
      errors.diastolic = { code: 'systolicGtDiastolic' };
    }
  }

  const measurementInputs = [
    form.systolic,
    form.diastolic,
    form.heartRate,
    form.temperature,
    form.respiratoryRate,
    form.spo2,
  ];
  if (measurementInputs.every(value => value.trim() === '')) {
    errors.general = { code: 'atLeastOne' };
  }

  if (Object.keys(errors).length > 0) {
    return { errors, measurements: null };
  }

  return {
    errors,
    measurements: {
      systolic,
      diastolic,
      heart_rate: heartRate,
      temperature_c: temperatureC,
      respiratory_rate: respiratoryRate,
      spo2,
    },
  };
}

export function formatVitalTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timePart = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}
