import {
  VITAL_LIMITS,
  convertTemperatureInput,
  emptyVitalForm,
  formatTemperature,
  formatTemperatureInput,
  formatTemperatureRange,
  formatVitalTimestamp,
  getTemperatureLimits,
  parseVitalForm,
  toCanonicalTemperatureC,
  toDisplayTemperature,
  vitalToForm,
} from '../../constants/vitals';

describe('temperature conversions', () => {
  it('converts canonical Celsius to display units', () => {
    expect(toDisplayTemperature(37, '°C')).toBe(37);
    expect(toDisplayTemperature(37, '°F')).toBe(98.6);
    expect(toDisplayTemperature(36.8, '°F')).toBe(98.2);
    expect(formatTemperature(36.8, '°C')).toBe('36.8');
    expect(formatTemperature(36.8, '°F')).toBe('98.2');
    expect(formatTemperature(null, '°C')).toBe('—');
    expect(formatTemperature(undefined, '°F')).toBe('—');
  });

  it('converts display temperatures back to canonical Celsius', () => {
    expect(toCanonicalTemperatureC(37, '°C')).toBe(37);
    expect(toCanonicalTemperatureC(98.6, '°F')).toBe(37);
    expect(toCanonicalTemperatureC(99, '°F')).toBe(37.22);
  });

  it('formats ranges and limits per unit', () => {
    expect(formatTemperatureRange('°C')).toBe('36.1–37.2 °C');
    expect(formatTemperatureRange('°F')).toBe('97.0–99.0 °F');
    expect(getTemperatureLimits('°C')).toEqual({ min: 30, max: 45 });
    expect(getTemperatureLimits('°F')).toEqual({ min: 86, max: 113 });
  });

  it('formats and converts temperature input values', () => {
    expect(formatTemperatureInput(36.8, '°C')).toBe('36.8');
    expect(formatTemperatureInput(36.8, '°F')).toBe('98.2');
    expect(formatTemperatureInput(null, '°F')).toBe('');
    expect(convertTemperatureInput('36.8', '°C', '°F')).toBe('98.2');
    expect(convertTemperatureInput('36,8', '°C', '°F')).toBe('98.2');
    expect(convertTemperatureInput('98.6', '°F', '°C')).toBe('37');
    expect(convertTemperatureInput('36.8', '°C', '°C')).toBe('36.8');
    expect(convertTemperatureInput('', '°C', '°F')).toBe('');
    expect(convertTemperatureInput('abc', '°C', '°F')).toBe('abc');
  });
});

describe('vitalToForm', () => {
  it('fills form fields and converts temperature to the display unit', () => {
    const form = vitalToForm({
      systolic: 120,
      diastolic: 80,
      heart_rate: 72,
      temperature_c: 36.8,
      respiratory_rate: 16,
      spo2: 98,
    }, '°F');
    expect(form).toEqual({
      systolic: '120',
      diastolic: '80',
      heartRate: '72',
      temperature: '98.2',
      respiratoryRate: '16',
      spo2: '98',
    });
  });

  it('uses empty strings for missing measurements', () => {
    const form = vitalToForm({
      systolic: null,
      diastolic: null,
      heart_rate: null,
      temperature_c: null,
      respiratory_rate: null,
      spo2: null,
    }, '°C');
    expect(form).toEqual(emptyVitalForm());
  });
});

describe('parseVitalForm', () => {
  it('accepts a complete set of vital signs', () => {
    const result = parseVitalForm({
      systolic: '120',
      diastolic: '80',
      heartRate: '72',
      temperature: '36.8',
      respiratoryRate: '16',
      spo2: '98',
    }, '°C');
    expect(result.errors).toEqual({});
    expect(result.measurements).toEqual({
      systolic: 120,
      diastolic: 80,
      heart_rate: 72,
      temperature_c: 36.8,
      respiratory_rate: 16,
      spo2: 98,
    });
  });

  it('accepts a single measurement', () => {
    const result = parseVitalForm({ ...emptyVitalForm(), heartRate: '72' }, '°C');
    expect(result.errors).toEqual({});
    expect(result.measurements).toEqual({
      systolic: null,
      diastolic: null,
      heart_rate: 72,
      temperature_c: null,
      respiratory_rate: null,
      spo2: null,
    });
  });

  it('accepts boundary values', () => {
    const low = parseVitalForm({
      systolic: '50',
      diastolic: '30',
      heartRate: '20',
      temperature: '30',
      respiratoryRate: '4',
      spo2: '50',
    }, '°C');
    expect(low.errors).toEqual({});
    expect(low.measurements).toMatchObject({
      systolic: 50,
      diastolic: 30,
      heart_rate: 20,
      temperature_c: 30,
      respiratory_rate: 4,
      spo2: 50,
    });

    const high = parseVitalForm({
      systolic: '300',
      diastolic: '200',
      heartRate: '250',
      temperature: '45',
      respiratoryRate: '80',
      spo2: '100',
    }, '°C');
    expect(high.errors).toEqual({});
    expect(high.measurements).toMatchObject({
      systolic: 300,
      diastolic: 200,
      heart_rate: 250,
      temperature_c: 45,
      respiratory_rate: 80,
      spo2: 100,
    });
  });

  it('converts Fahrenheit temperature input to Celsius for storage', () => {
    const result = parseVitalForm({
      ...emptyVitalForm(),
      temperature: '98.6',
    }, '°F');
    expect(result.errors).toEqual({});
    expect(result.measurements?.temperature_c).toBe(37);

    const boundary = parseVitalForm({ ...emptyVitalForm(), temperature: '86' }, '°F');
    expect(boundary.errors).toEqual({});
    expect(boundary.measurements?.temperature_c).toBe(30);
  });

  it('requires at least one measurement', () => {
    const empty = parseVitalForm(emptyVitalForm(), '°C');
    expect(empty.errors.general).toEqual({ code: 'atLeastOne' });
    expect(empty.measurements).toBeNull();
  });

  it('requires blood pressure values as a pair', () => {
    const systolicOnly = parseVitalForm({ ...emptyVitalForm(), systolic: '120' }, '°C');
    expect(systolicOnly.errors.diastolic).toEqual({ code: 'bpPair' });
    expect(systolicOnly.measurements).toBeNull();

    const diastolicOnly = parseVitalForm({ ...emptyVitalForm(), diastolic: '80' }, '°C');
    expect(diastolicOnly.errors.systolic).toEqual({ code: 'bpPair' });
    expect(diastolicOnly.measurements).toBeNull();
  });

  it('requires systolic to be greater than diastolic', () => {
    const equal = parseVitalForm({ ...emptyVitalForm(), systolic: '80', diastolic: '80' }, '°C');
    expect(equal.errors.diastolic).toEqual({ code: 'systolicGtDiastolic' });
    expect(equal.measurements).toBeNull();

    const reversed = parseVitalForm({ ...emptyVitalForm(), systolic: '70', diastolic: '90' }, '°C');
    expect(reversed.errors.diastolic).toEqual({ code: 'systolicGtDiastolic' });
    expect(reversed.measurements).toBeNull();
  });

  it('rejects out-of-range values', () => {
    const systolicLow = parseVitalForm({ ...emptyVitalForm(), systolic: '49', diastolic: '80' }, '°C');
    expect(systolicLow.errors.systolic).toEqual({
      code: 'outOfRange',
      params: { min: VITAL_LIMITS.systolic.min, max: VITAL_LIMITS.systolic.max, unitKey: 'mmHg' },
    });

    const diastolicHigh = parseVitalForm({ ...emptyVitalForm(), systolic: '220', diastolic: '201' }, '°C');
    expect(diastolicHigh.errors.diastolic?.code).toBe('outOfRange');

    const heartRateLow = parseVitalForm({ ...emptyVitalForm(), heartRate: '19' }, '°C');
    expect(heartRateLow.errors.heartRate?.code).toBe('outOfRange');
    const heartRateHigh = parseVitalForm({ ...emptyVitalForm(), heartRate: '251' }, '°C');
    expect(heartRateHigh.errors.heartRate?.code).toBe('outOfRange');

    const respiratoryLow = parseVitalForm({ ...emptyVitalForm(), respiratoryRate: '3' }, '°C');
    expect(respiratoryLow.errors.respiratoryRate?.code).toBe('outOfRange');
    const respiratoryHigh = parseVitalForm({ ...emptyVitalForm(), respiratoryRate: '81' }, '°C');
    expect(respiratoryHigh.errors.respiratoryRate?.code).toBe('outOfRange');

    const spo2Low = parseVitalForm({ ...emptyVitalForm(), spo2: '49' }, '°C');
    expect(spo2Low.errors.spo2?.code).toBe('outOfRange');
    const spo2High = parseVitalForm({ ...emptyVitalForm(), spo2: '101' }, '°C');
    expect(spo2High.errors.spo2?.code).toBe('outOfRange');
  });

  it('enforces temperature limits in the selected unit', () => {
    const lowC = parseVitalForm({ ...emptyVitalForm(), temperature: '29.9' }, '°C');
    expect(lowC.errors.temperature).toEqual({
      code: 'outOfRange',
      params: { min: 30, max: 45, unit: '°C' },
    });
    const highC = parseVitalForm({ ...emptyVitalForm(), temperature: '45.1' }, '°C');
    expect(highC.errors.temperature?.code).toBe('outOfRange');

    const lowF = parseVitalForm({ ...emptyVitalForm(), temperature: '85.9' }, '°F');
    expect(lowF.errors.temperature).toEqual({
      code: 'outOfRange',
      params: { min: 86, max: 113, unit: '°F' },
    });
    const highF = parseVitalForm({ ...emptyVitalForm(), temperature: '113.1' }, '°F');
    expect(highF.errors.temperature?.code).toBe('outOfRange');
  });

  it('rejects non-integer values for integer-only measurements', () => {
    const result = parseVitalForm({ ...emptyVitalForm(), heartRate: '72.5' }, '°C');
    expect(result.errors.heartRate).toEqual({ code: 'wholeNumber' });
    expect(result.measurements).toBeNull();
  });

  it('rejects non-numeric values', () => {
    const result = parseVitalForm({
      ...emptyVitalForm(),
      heartRate: 'abc',
      temperature: 'warm',
    }, '°C');
    expect(result.errors.heartRate).toEqual({ code: 'invalidNumber' });
    expect(result.errors.temperature).toEqual({ code: 'invalidNumber' });
    expect(result.measurements).toBeNull();
  });

  it('accepts comma decimal input for temperature', () => {
    const result = parseVitalForm({ ...emptyVitalForm(), temperature: '36,8' }, '°C');
    expect(result.errors).toEqual({});
    expect(result.measurements?.temperature_c).toBe(36.8);
  });
});

describe('formatVitalTimestamp', () => {
  it('returns invalid input unchanged', () => {
    expect(formatVitalTimestamp('not-a-date')).toBe('not-a-date');
  });

  it('formats a valid ISO timestamp with date and time', () => {
    const formatted = formatVitalTimestamp('2026-12-25T08:30:00.000Z');
    expect(formatted).not.toBe('2026-12-25T08:30:00.000Z');
    expect(formatted).toContain('2026');
    expect(formatted).toContain('·');
  });
});
