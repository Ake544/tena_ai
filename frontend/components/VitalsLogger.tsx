import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import VitalFormFields from './VitalFormFields';
import { colors } from '../constants/theme';
import {
  convertTemperatureInput,
  emptyVitalForm,
  parseVitalForm,
  type TemperatureUnit,
  type VitalErrors,
  type VitalFormState,
} from '../constants/vitals';
import { useTemperatureUnit } from '../contexts/TemperatureUnitContext';
import { dbService } from '../services/db';
import { syncService } from '../services/sync';
import { vitalService } from '../services/vital';

export default function VitalsLogger() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { tempUnit, setTempUnit } = useTemperatureUnit();
  const [form, setForm] = useState<VitalFormState>(emptyVitalForm);
  const [errors, setErrors] = useState<VitalErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (next: VitalFormState) => {
    setForm(next);
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const handleTempUnitChange = async (next: TemperatureUnit) => {
    if (next === tempUnit) return;
    setForm(prev => ({ ...prev, temperature: convertTemperatureInput(prev.temperature, tempUnit, next) }));
    setErrors({});
    await setTempUnit(next);
  };

  const handleSave = async () => {
    const { errors: nextErrors, measurements } = parseVitalForm(form, tempUnit);
    setErrors(nextErrors);
    if (!measurements) return;

    setSubmitting(true);
    let queued = false;
    const measuredAt = new Date().toISOString();
    try {
      const online = await syncService.isOnline();
      if (online) {
        try {
          await vitalService.log({ ...measurements, measured_at: measuredAt });
        } catch {
          await dbService.saveVital({ ...measurements, measured_at: measuredAt });
          queued = true;
        }
      } else {
        await dbService.saveVital({ ...measurements, measured_at: measuredAt });
        queued = true;
      }
      queryClient.invalidateQueries({ queryKey: ['vitals'] });
      setForm(emptyVitalForm());
      setErrors({});
      Alert.alert(t('vitals.savedTitle'), queued ? t('vitals.savedOfflineBody') : t('vitals.savedBody'));
    } catch {
      Alert.alert(t('common.error'), t('vitals.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View>
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.t3 }}>
          {t('vitals.logTitle')}
        </Text>
        <Text style={{ fontSize: 12, color: colors.t3, marginTop: 4, lineHeight: 17 }}>
          {t('vitals.logSubtitle')}
        </Text>
      </View>

      <VitalFormFields
        form={form}
        onChange={handleChange}
        errors={errors}
        tempUnit={tempUnit}
        onTempUnitChange={handleTempUnitChange}
      />

      {errors.general && (
        <Text style={{ fontSize: 12, color: colors.red, marginHorizontal: 20, marginTop: 10 }}>
          {t(`vitals.errors.${errors.general.code}`)}
        </Text>
      )}

      <View style={{ marginHorizontal: 16, marginTop: 16 }}>
        <Button
          title={submitting ? t('vitals.saving') : t('vitals.saveVitals')}
          onPress={handleSave}
          loading={submitting}
          variant="primary"
        />
      </View>
    </View>
  );
}
