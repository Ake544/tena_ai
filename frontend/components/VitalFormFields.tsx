import type { ReactNode } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, shadows } from '../constants/theme';
import {
  TEMPERATURE_UNITS,
  formatTemperatureRange,
  type TemperatureUnit,
  type VitalErrors,
  type VitalFieldError,
  type VitalFormState,
} from '../constants/vitals';

interface VitalFormFieldsProps {
  form: VitalFormState;
  onChange: (next: VitalFormState) => void;
  errors: VitalErrors;
  tempUnit: TemperatureUnit;
  onTempUnitChange: (next: TemperatureUnit) => void;
  embedded?: boolean;
  padded?: boolean;
}

interface NumericFieldProps {
  label: string;
  unit?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  decimal?: boolean;
  error?: VitalFieldError;
  embedded?: boolean;
  errorText: ReactNode;
}

function NumericField({
  label,
  unit,
  value,
  onChangeText,
  placeholder,
  decimal,
  error,
  embedded,
  errorText,
}: NumericFieldProps) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.t3, marginBottom: 6 }}>{label}</Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: embedded ? colors.surface : colors.bg2,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: error ? colors.red : 'transparent',
          paddingHorizontal: 12,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.t4}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          maxLength={6}
          style={{
            flex: 1,
            paddingVertical: 11,
            fontSize: 18,
            fontWeight: '700',
            color: colors.t1,
            fontVariant: ['tabular-nums'],
          }}
        />
        {unit ? (
          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.t3, marginLeft: 4 }}>{unit}</Text>
        ) : null}
      </View>
      {errorText}
    </View>
  );
}

export default function VitalFormFields({
  form,
  onChange,
  errors,
  tempUnit,
  onTempUnitChange,
  embedded = false,
  padded = true,
}: VitalFormFieldsProps) {
  const { t } = useTranslation();

  const updateField = (field: keyof VitalFormState, value: string) => {
    onChange({ ...form, [field]: value });
  };

  const renderError = (error?: VitalFieldError) => {
    if (!error) return null;
    const params: Record<string, any> = { ...(error.params ?? {}) };
    if (typeof params.unitKey === 'string') {
      params.unit = String(t(`vitals.units.${params.unitKey}`));
    }
    return (
      <Text style={{ fontSize: 11, color: colors.red, marginTop: 4 }}>
        {String(t(`vitals.errors.${error.code}`, params))}
      </Text>
    );
  };

  const cardStyle = {
    backgroundColor: embedded ? colors.bg2 : colors.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(11,77,59,0.06)',
    ...(embedded ? {} : shadows.sm),
  };

  const cardHeaderStyle = {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 12,
    marginBottom: 12,
  };

  const cardTitleStyle = { fontSize: 14, fontWeight: '700' as const, color: colors.t1 };
  const hintStyle = { fontSize: 11, color: colors.t3, marginTop: 2, lineHeight: 15 };

  return (
    <View style={{ gap: 12, paddingHorizontal: padded ? 16 : 0 }}>
      <View style={cardStyle}>
        <View style={cardHeaderStyle}>
          <View style={{ flex: 1 }}>
            <Text style={cardTitleStyle}>{t('vitals.bloodPressure')}</Text>
            <Text style={hintStyle}>{t('vitals.hintBp')}</Text>
          </View>
          <Feather name="activity" size={18} color={colors.green} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <NumericField
            label={t('vitals.systolic')}
            unit="mmHg"
            value={form.systolic}
            onChangeText={(text) => updateField('systolic', text)}
            placeholder="120"
            error={errors.systolic}
            embedded={embedded}
            errorText={renderError(errors.systolic)}
          />
          <NumericField
            label={t('vitals.diastolic')}
            unit="mmHg"
            value={form.diastolic}
            onChangeText={(text) => updateField('diastolic', text)}
            placeholder="80"
            error={errors.diastolic}
            embedded={embedded}
            errorText={renderError(errors.diastolic)}
          />
        </View>
      </View>

      <View style={cardStyle}>
        <View style={cardHeaderStyle}>
          <View style={{ flex: 1 }}>
            <Text style={cardTitleStyle}>{t('vitals.heartRate')}</Text>
            <Text style={hintStyle}>{t('vitals.hintHeartRate')}</Text>
          </View>
          <Feather name="heart" size={18} color={colors.green} />
        </View>
        <NumericField
          label={t('vitals.heartRateLabel')}
          unit="bpm"
          value={form.heartRate}
          onChangeText={(text) => updateField('heartRate', text)}
          placeholder="72"
          error={errors.heartRate}
          embedded={embedded}
          errorText={renderError(errors.heartRate)}
        />
      </View>

      <View style={cardStyle}>
        <View style={cardHeaderStyle}>
          <View style={{ flex: 1 }}>
            <Text style={cardTitleStyle}>{t('vitals.temperature')}</Text>
            <Text style={hintStyle}>{t('vitals.hintTemperature', { range: formatTemperatureRange(tempUnit) })}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                gap: 2,
                backgroundColor: embedded ? colors.surface : colors.bg2,
                borderRadius: 50,
                padding: 3,
              }}
            >
              {TEMPERATURE_UNITS.map((option) => (
                <TouchableOpacity
                  key={option}
                  onPress={() => onTempUnitChange(option)}
                  style={{
                    paddingVertical: 4,
                    paddingHorizontal: 10,
                    borderRadius: 50,
                    backgroundColor: tempUnit === option ? colors.green : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      color: tempUnit === option ? colors.white : colors.t3,
                    }}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Feather name="thermometer" size={18} color={colors.green} />
          </View>
        </View>
        <NumericField
          label={t('vitals.temperatureLabel', { unit: tempUnit })}
          value={form.temperature}
          onChangeText={(text) => updateField('temperature', text)}
          placeholder={tempUnit === '°C' ? '36.8' : '98.2'}
          decimal
          error={errors.temperature}
          embedded={embedded}
          errorText={renderError(errors.temperature)}
        />
      </View>

      <View style={cardStyle}>
        <View style={cardHeaderStyle}>
          <View style={{ flex: 1 }}>
            <Text style={cardTitleStyle}>{t('vitals.respiratoryRate')}</Text>
            <Text style={hintStyle}>{t('vitals.hintRespiratoryRate')}</Text>
          </View>
          <Feather name="wind" size={18} color={colors.green} />
        </View>
        <NumericField
          label={t('vitals.respiratoryRateLabel')}
          unit={t('vitals.units.breathsPerMin')}
          value={form.respiratoryRate}
          onChangeText={(text) => updateField('respiratoryRate', text)}
          placeholder="16"
          error={errors.respiratoryRate}
          embedded={embedded}
          errorText={renderError(errors.respiratoryRate)}
        />
      </View>

      <View style={cardStyle}>
        <View style={cardHeaderStyle}>
          <View style={{ flex: 1 }}>
            <Text style={cardTitleStyle}>{t('vitals.spo2')}</Text>
            <Text style={hintStyle}>{t('vitals.hintSpo2')}</Text>
          </View>
          <Feather name="droplet" size={18} color={colors.green} />
        </View>
        <NumericField
          label={t('vitals.spo2Label')}
          unit="%"
          value={form.spo2}
          onChangeText={(text) => updateField('spo2', text)}
          placeholder="98"
          error={errors.spo2}
          embedded={embedded}
          errorText={renderError(errors.spo2)}
        />
      </View>
    </View>
  );
}
