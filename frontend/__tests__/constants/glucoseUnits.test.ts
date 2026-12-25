import {
  clampGlucoseMgdl,
  convertMgdlText,
  formatGlucose,
  formatGlucoseRange,
  getValueOptions,
  glucoseStep,
  parseGlucoseInput,
  toCanonicalMgdl,
  toDisplayGlucose,
} from '../../constants/glucoseUnits';

describe('glucose unit conversions', () => {
  it('converts canonical mg/dL to display units', () => {
    expect(toDisplayGlucose(118, 'mg/dL')).toBe(118);
    expect(toDisplayGlucose(118, 'mmol/L')).toBe(6.5);
    expect(toDisplayGlucose(126, 'mmol/L')).toBe(7);
    expect(formatGlucose(118, 'mg/dL')).toBe('118');
    expect(formatGlucose(118, 'mmol/L')).toBe('6.5');
    expect(formatGlucose(null, 'mmol/L')).toBe('—');
  });

  it('converts display units back to canonical mg/dL', () => {
    expect(toCanonicalMgdl(118, 'mg/dL')).toBe(118);
    expect(toCanonicalMgdl(7, 'mmol/L')).toBe(126);
    expect(toCanonicalMgdl(6.5, 'mmol/L')).toBe(117);
  });

  it('clamps canonical values to the supported range', () => {
    expect(clampGlucoseMgdl(10)).toBe(20);
    expect(clampGlucoseMgdl(800)).toBe(600);
    expect(clampGlucoseMgdl(toCanonicalMgdl(40, 'mmol/L'))).toBe(600);
  });

  it('formats ranges and steps per unit', () => {
    expect(formatGlucoseRange(80, 130, 'mmol/L')).toBe('4.4–7.2');
    expect(formatGlucoseRange(80, 130, 'mg/dL')).toBe('80–130');
    expect(glucoseStep('mg/dL')).toBe(1);
    expect(glucoseStep('mmol/L')).toBe(0.1);
  });

  it('builds picker options covering the full range', () => {
    const mgdl = getValueOptions('mg/dL');
    expect(mgdl[0]).toBe(20);
    expect(mgdl[mgdl.length - 1]).toBe(600);
    expect(mgdl).toHaveLength(581);

    const mmol = getValueOptions('mmol/L');
    expect(mmol[0]).toBe(1.1);
    expect(mmol[mmol.length - 1]).toBe(33.3);
    expect(mmol).toContain(6.5);
    expect(mmol).toContain(7);
  });

  it('parses manual glucose input in the selected unit', () => {
    expect(parseGlucoseInput(' 118 ', 'mg/dL')).toBe(118);
    expect(parseGlucoseInput('6,5', 'mmol/L')).toBe(117);
    expect(parseGlucoseInput('33.3', 'mmol/L')).toBe(600);
    expect(parseGlucoseInput('20', 'mg/dL')).toBe(20);
    expect(parseGlucoseInput('600', 'mg/dL')).toBe(600);
  });

  it('rejects invalid or out-of-range manual glucose input', () => {
    expect(parseGlucoseInput('', 'mg/dL')).toBeNull();
    expect(parseGlucoseInput('abc', 'mg/dL')).toBeNull();
    expect(parseGlucoseInput('19', 'mg/dL')).toBeNull();
    expect(parseGlucoseInput('601', 'mg/dL')).toBeNull();
    expect(parseGlucoseInput('1.0', 'mmol/L')).toBeNull();
    expect(parseGlucoseInput('33.4', 'mmol/L')).toBeNull();
  });

  it('converts mg/dL values in generated alert and tip text', () => {
    expect(convertMgdlText('A reading below 70 mg/dL needs attention.', 'mmol/L'))
      .toBe('A reading below 3.9 mmol/L needs attention.');
    expect(convertMgdlText('Readings were 300, 280, 270 mg/dL over 3 days.', 'mmol/L'))
      .toBe('Readings were 16.6, 15.5, 15.0 mmol/L over 3 days.');
    expect(convertMgdlText('Target range 70-180 mg/dL.', 'mmol/L'))
      .toBe('Target range 3.9-10.0 mmol/L.');
    expect(convertMgdlText('A reading below 70 mg/dL needs attention.', 'mg/dL'))
      .toBe('A reading below 70 mg/dL needs attention.');
  });
});
