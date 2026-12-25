import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VitalFormFields from './VitalFormFields';
import { colors, shadows } from '../constants/theme';
import {
  convertTemperatureInput,
  emptyVitalForm,
  formatVitalTimestamp,
  parseVitalForm,
  vitalToForm,
  type TemperatureUnit,
  type VitalErrors,
  type VitalFormState,
} from '../constants/vitals';
import { useTemperatureUnit } from '../contexts/TemperatureUnitContext';
import { dbService } from '../services/db';
import { vitalService, type VitalListEntry } from '../services/vital';

interface VitalEditModalProps {
  entry: VitalListEntry | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function VitalEditModal({ entry, onClose, onSaved }: VitalEditModalProps) {
  const { t } = useTranslation();
  const { tempUnit, setTempUnit } = useTemperatureUnit();
  const [form, setForm] = useState<VitalFormState>(emptyVitalForm);
  const [errors, setErrors] = useState<VitalErrors>({});
  const [saving, setSaving] = useState(false);

  const entryKey = entry ? (entry.kind === 'pending' ? `pending-${entry.localId}` : `server-${entry.id}`) : null;

  useEffect(() => {
    if (entry) {
      setForm(vitalToForm(entry, tempUnit));
      setErrors({});
    }
    // Only reload the form when a different entry is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryKey]);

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

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSave = async () => {
    if (!entry) return;
    const { errors: nextErrors, measurements } = parseVitalForm(form, tempUnit);
    setErrors(nextErrors);
    if (!measurements) return;

    setSaving(true);
    try {
      if (entry.kind === 'pending') {
        await dbService.updatePendingVital(entry.localId, measurements);
      } else {
        await vitalService.update(entry.id, measurements);
      }
      onSaved();
    } catch {
      Alert.alert(t('common.error'), t('vitals.updateError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={entry !== null} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingTop: 24,
              paddingBottom: 36,
              maxHeight: '92%',
              ...shadows.md,
            }}
          >
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.bg2, alignSelf: 'center', marginBottom: 18 }} />
            <View style={{ paddingHorizontal: 24, marginBottom: 14 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.t1 }}>{t('vitals.editTitle')}</Text>
              {entry && (
                <Text style={{ fontSize: 12, color: colors.t3, marginTop: 3 }}>
                  {formatVitalTimestamp(entry.measured_at)}
                </Text>
              )}
            </View>

            <ScrollView
              contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <VitalFormFields
                form={form}
                onChange={handleChange}
                errors={errors}
                tempUnit={tempUnit}
                onTempUnitChange={handleTempUnitChange}
                embedded
                padded={false}
              />
              {errors.general && (
                <Text style={{ fontSize: 12, color: colors.red, marginTop: 10 }}>
                  {t(`vitals.errors.${errors.general.code}`)}
                </Text>
              )}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 16, paddingHorizontal: 24 }}>
              <TouchableOpacity
                onPress={handleClose}
                disabled={saving}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.bg2, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t2 }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={{
                  flex: 2,
                  paddingVertical: 14,
                  borderRadius: 9999,
                  backgroundColor: colors.green,
                  alignItems: 'center',
                  opacity: saving ? 0.6 : 1,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>
                  {saving ? t('vitals.saving') : t('vitals.saveChanges')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
