import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { View, Text, TouchableOpacity, BackHandler } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, shadows } from '../constants/theme';
import { classifyGlucose } from '../constants/glucoseTargets';
import { formatGlucose } from '../constants/glucoseUnits';
import { useGlucoseUnit } from '../contexts/GlucoseUnitContext';
import { patientService } from '../services/patient';
import { syncService } from '../services/sync';

export default function LogSuccessScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { unit } = useGlucoseUnit();
  const { value, reading_type } = useLocalSearchParams<{ value: string; reading_type: string }>();
  const statsQ = useQuery({ queryKey: ['glucose', 'stats'], queryFn: patientService.getStats, retry: false });
  const streak = statsQ.data?.days_logged ?? 0;

  useEffect(() => {
    syncService.syncPending().catch(() => {});
  }, []);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/(tabs)/home');
      return true;
    });
    return () => back.remove();
  }, []);

  const numValue = parseFloat(value || '0');
  const { status, target } = classifyGlucose(numValue, reading_type);
  const lowDisplay = formatGlucose(target.low, unit);
  const highDisplay = formatGlucose(target.high, unit);
  const isNormal = status === 'normal';
  const isLow = status === 'low';
  const readingLabel = reading_type || '';
  const targetLabel = t(`logSuccess.targets.${target.labelKey}`);
  const affirmationKey: Record<string, string> = {
    Fasting: 'affirmation1',
    'Post-Breakfast': 'affirmation2',
    'Pre-Lunch': 'affirmation3',
    'Post-Lunch': 'affirmation4',
    'Pre-Dinner': 'affirmation5',
    Bedtime: 'affirmation6',
  };
  const affirmation = t(`logSuccess.${affirmationKey[reading_type || ''] || 'fallback'}`);
  const valueColor = isNormal ? colors.green : isLow ? colors.red : '#9A6200';
  const iconBg = isNormal ? colors.greenLight : isLow ? colors.redLight : colors.goldLight;
  const statusLabel = isNormal
    ? t('logSuccess.inRangeLabel')
    : isLow
      ? t('logSuccess.lowLabel')
      : t('logSuccess.highLabel');

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
          {isNormal ? (
            <Feather name="check" size={40} color={colors.green} />
          ) : (
            <Feather name="alert-triangle" size={36} color={isLow ? colors.red : '#9A6200'} />
          )}
        </View>

        <Text style={{ fontSize: 28, fontWeight: '800', color: colors.t1, textAlign: 'center' }}>{t('logSuccess.title')}</Text>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 16 }}>
          <Text style={{ fontSize: 52, fontWeight: '800', color: valueColor, fontVariant: ['tabular-nums'] }}>{formatGlucose(numValue, unit)}</Text>
          <Text style={{ fontSize: 16, color: colors.t3 }}>{unit}</Text>
        </View>

        <View style={{ paddingVertical: 6, paddingHorizontal: 16, borderRadius: 50, backgroundColor: colors.bg2, marginTop: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.t2 }}>{reading_type}</Text>
        </View>

        <View style={{ paddingVertical: 5, paddingHorizontal: 12, borderRadius: 50, backgroundColor: isNormal ? colors.greenLight : isLow ? colors.redLight : colors.goldLight, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: valueColor }}>{statusLabel}</Text>
        </View>
        <Text style={{ fontSize: 11, color: colors.t3, marginTop: 6, textAlign: 'center' }}>
          {t('logSuccess.targetSummary', { readingType: readingLabel, low: lowDisplay, high: highDisplay, unit })}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(11,77,59,0.06)', ...shadows.sm }}>
          <MaterialCommunityIcons name="fire" size={28} color={colors.gold2} />
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.t1, fontVariant: ['tabular-nums'] }}>{streak}</Text>
            <Text style={{ fontSize: 12, color: colors.t3 }}>{t('logSuccess.dayStreak')}</Text>
          </View>
        </View>

        {isNormal ? (
          <View style={{ marginTop: 20, backgroundColor: colors.greenXlight, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(11,77,59,0.08)' }}>
            <Text style={{ fontSize: 13, color: colors.green, lineHeight: 20, textAlign: 'center' }}>{affirmation}</Text>
          </View>
        ) : (
          <View style={{ marginTop: 20, backgroundColor: isLow ? colors.redLight : colors.goldLight, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: isLow ? 'rgba(217,79,61,0.18)' : 'rgba(154,98,0,0.18)', width: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Feather name="alert-circle" size={18} color={isLow ? colors.red : '#9A6200'} />
              <Text style={{ fontSize: 14, fontWeight: '800', color: isLow ? colors.red : '#9A6200', flex: 1 }}>
                {t(isLow ? 'logSuccess.lowTitle' : 'logSuccess.highTitle')}
              </Text>
            </View>
            <Text style={{ fontSize: 12.5, color: colors.t2, lineHeight: 19 }}>
              {t(isLow ? 'logSuccess.lowBody' : 'logSuccess.highBody', {
                low: lowDisplay,
                high: highDisplay,
                readingType: targetLabel,
                unit,
              })}
            </Text>
            {isLow && numValue < 54 && (
              <Text style={{ fontSize: 12.5, color: colors.red, fontWeight: '700', lineHeight: 19, marginTop: 8 }}>
                {t('logSuccess.lowSevere')}
              </Text>
            )}
            {!isLow && numValue >= 300 && (
              <Text style={{ fontSize: 12.5, color: '#9A6200', fontWeight: '700', lineHeight: 19, marginTop: 8 }}>
                {t('logSuccess.highVeryHigh')}
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity
          onPress={() => router.replace('/(tabs)/home')}
          style={{ marginTop: 32, width: '100%', paddingVertical: 16, backgroundColor: colors.green, borderRadius: 9999, alignItems: 'center', ...shadows.md }}
        >
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.white }}>{t('logSuccess.backHome')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.replace('/(tabs)/log')}
          style={{ marginTop: 12, paddingVertical: 12 }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.t3 }}>{t('logSuccess.logAnother')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
