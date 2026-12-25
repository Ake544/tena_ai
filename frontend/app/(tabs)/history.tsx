import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { Alert, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, shadows } from '../../constants/theme';
import Card from '../../components/Card';
import Spinner from '../../components/Spinner';
import VitalEditModal from '../../components/VitalEditModal';
import { HistorySkeleton } from '../../components/Skeletons';
import AlertLanguageSwitcher from '../../components/AlertLanguageSwitcher';
import { historyService, type AlertItem } from '../../services/history';
import { exportService } from '../../services/export';
import { symptomService } from '../../services/symptom';
import { dbService } from '../../services/db';
import { syncService } from '../../services/sync';
import { vitalService, type VitalListEntry } from '../../services/vital';
import { convertMgdlText, formatGlucose, type GlucoseUnit } from '../../constants/glucoseUnits';
import { formatTemperature, formatVitalTimestamp } from '../../constants/vitals';
import { useGlucoseUnit } from '../../contexts/GlucoseUnitContext';
import { useTemperatureUnit } from '../../contexts/TemperatureUnitContext';
import { useAlertLanguage } from '../../hooks/useAlertLanguage';

const SLOT_ORDER = ['Fasting', 'Post-Breakfast', 'Pre-Lunch', 'Post-Lunch', 'Pre-Dinner', 'Post-Dinner', 'Bedtime'];
const VITALS_PREVIEW_COUNT = 3;

function slotColor(val: number | null) {
  if (val === null) return colors.t4;
  if (val > 180) return colors.red;
  if (val > 140) return colors.amber;
  if (val < 70) return '#D94F3D';
  return colors.green;
}

function VitalChip({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={{ backgroundColor: colors.bg2, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Feather name={icon} size={11} color={colors.green} />
        <Text style={{ fontSize: 9, fontWeight: '700', color: colors.t3 }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.t1, marginTop: 2, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

function HistoryAlertCard({
  alert,
  unit,
  onPress,
}: {
  alert: AlertItem;
  unit: GlucoseUnit;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { sections, active, activeCode, setSelected } = useAlertLanguage(alert.body);
  const title = active?.title ?? alert.title;
  const body = active?.text ?? alert.body;

  return (
    <Card style={{ marginHorizontal: 16, marginBottom: 8 }}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.75}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          <View style={{ width: 32, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={alert.severity === 'urgent' ? 'alert-triangle' : 'alert-circle'} size={20} color={alert.severity === 'urgent' ? colors.red : colors.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.t1 }}>{convertMgdlText(title, unit)}</Text>
            <Text style={{ fontSize: 11, color: colors.t3, marginTop: 2 }}>{convertMgdlText(body, unit)}</Text>
          </View>
          <View style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 50, backgroundColor: alert.severity === 'urgent' ? colors.redLight : colors.amberLight }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: alert.severity === 'urgent' ? colors.red : colors.amber }}>{alert.severity === 'urgent' ? t('history.urgent') : t('history.warning')}</Text>
          </View>
        </View>
      </TouchableOpacity>
      {sections.length > 1 && (
        <AlertLanguageSwitcher
          sections={sections}
          activeCode={activeCode}
          onSelect={setSelected}
          compact
          style={{ marginTop: 8, marginLeft: 44 }}
        />
      )}
    </Card>
  );
}

export default function HistoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { unit } = useGlucoseUnit();
  const { tempUnit } = useTemperatureUnit();
  const [exporting, setExporting] = useState(false);
  const [showAllVitals, setShowAllVitals] = useState(false);
  const [editVital, setEditVital] = useState<VitalListEntry | null>(null);
  const [deletingVitalId, setDeletingVitalId] = useState<string | null>(null);

  const summaryQ = useQuery({ queryKey: ['history', 'summary', 30], queryFn: () => historyService.getSummary(30), retry: false });
  const alertsQ = useQuery({ queryKey: ['history', 'alerts', 30], queryFn: () => historyService.getAlerts(30), retry: false });
  const symptomsQ = useQuery({ queryKey: ['history', 'symptoms', 30], queryFn: () => symptomService.history(30), retry: false });
  const vitalsQ = useQuery({ queryKey: ['vitals', 'history', 30], queryFn: () => vitalService.history(30), retry: false });
  const pendingVitalsQ = useQuery({
    queryKey: ['vitals', 'pending'],
    queryFn: () => dbService.getPendingVitals(),
    retry: false,
    staleTime: 0,
  });

  useEffect(() => {
    let active = true;
    syncService.syncPending()
      .then((result) => {
        if (!active || result.synced === 0) return;
        queryClient.invalidateQueries({ queryKey: ['vitals'] });
        queryClient.invalidateQueries({ queryKey: ['glucose'] });
        queryClient.invalidateQueries({ queryKey: ['history'] });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [queryClient]);

  const summary = summaryQ.data ?? null;
  const alerts = alertsQ.data ?? [];
  const symptoms = symptomsQ.data ?? [];
  const loading = [summaryQ, alertsQ, symptomsQ].some(q => q.isPending);

  const pendingVitals = pendingVitalsQ.data ?? [];
  const serverVitals = vitalsQ.data ?? [];
  const vitalEntries: VitalListEntry[] = [
    ...pendingVitals.map((v) => {
      const localId = v.id ?? 0;
      return {
        kind: 'pending' as const,
        localId,
        id: `local-${localId}`,
        measured_at: v.measured_at,
        systolic: v.systolic,
        diastolic: v.diastolic,
        heart_rate: v.heart_rate,
        temperature_c: v.temperature_c,
        respiratory_rate: v.respiratory_rate,
        spo2: v.spo2,
      };
    }),
    ...serverVitals.map((v) => ({ kind: 'server' as const, ...v })),
  ].sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime());
  const visibleVitals = showAllVitals ? vitalEntries : vitalEntries.slice(0, VITALS_PREVIEW_COUNT);
  const vitalsLoading = vitalsQ.isPending || pendingVitalsQ.isPending;

  const handleExport = async () => {
    setExporting(true);
    try {
      const url = await exportService.generatePdf(90, unit);
      router.push({ pathname: '/pdf-preview', params: { url } });
    } catch (err) {
      console.log('Export failed', err);
    } finally {
      setExporting(false);
    }
  };

  const handleVitalSaved = () => {
    setEditVital(null);
    queryClient.invalidateQueries({ queryKey: ['vitals'] });
  };

  const handleDeleteVital = (entry: VitalListEntry) => {
    Alert.alert(t('vitals.deleteTitle'), t('vitals.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeletingVitalId(entry.id);
          try {
            if (entry.kind === 'pending') {
              await dbService.deletePendingVital(entry.localId);
            } else {
              await vitalService.remove(entry.id);
            }
            queryClient.invalidateQueries({ queryKey: ['vitals'] });
          } catch {
            Alert.alert(t('common.error'), t('vitals.deleteError'));
          } finally {
            setDeletingVitalId(null);
          }
        },
      },
    ]);
  };

  const daysLogged = summary?.total_readings ? Math.min(summary.total_readings, 30) : 0;

  const slotEntries = SLOT_ORDER
    .map(name => ({ name, avg: summary?.avg_readings?.[name] ?? null }))
    .filter(s => s.avg !== null);

  const symptomFreq: { name: string; count: number; avgSev: number }[] = [];
  if (symptoms.length > 0) {
    const map = new Map<string, { total: number; sevSum: number; count: number }>();
    for (const s of symptoms) {
      const key = s.name.toLowerCase();
      const existing = map.get(key) || { total: 0, sevSum: 0, count: 0 };
      existing.total++;
      existing.sevSum += s.severity ?? 0;
      existing.count++;
      map.set(key, existing);
    }
    for (const [name, data] of map) {
      symptomFreq.push({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        count: data.total,
        avgSev: data.count > 0 ? Math.round((data.sevSum / data.count) * 10) / 10 : 0,
      });
    }
    symptomFreq.sort((a, b) => b.count - a.count);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 52, paddingBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={{ ...typography.title, color: colors.t1 }}>{t('history.title')}</Text>
          <Text style={{ ...typography.small, color: colors.t3, marginTop: 2 }}>{t('history.last30Days')}</Text>
        </View>
        <TouchableOpacity onPress={handleExport} disabled={exporting} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.greenLight, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 9999, opacity: exporting ? 0.6 : 1 }}>
          {exporting ? (
            <Spinner size={16} color={colors.green} />
          ) : (
            <Feather name="download" size={16} color={colors.green} />
          )}
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.green, marginLeft: 6 }}>{exporting ? t('history.exporting') : t('history.exportReport')}</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <HistorySkeleton />
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 126 }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 16 }}>
            <Card variant="sm" style={{ flex: 1, alignItems: 'center', ...shadows.sm }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.green }}>{summary?.days_in_range ?? 0}</Text>
              <Text style={{ fontSize: 10, color: colors.t3, marginTop: 2 }}>{t('history.inRange')}</Text>
              <Text style={{ fontSize: 9, color: colors.t4, marginTop: 1 }}>{t('history.days')}</Text>
            </Card>
            <Card variant="sm" style={{ flex: 1, alignItems: 'center', ...shadows.sm }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.red }}>{summary?.days_high ?? 0}</Text>
              <Text style={{ fontSize: 10, color: colors.t3, marginTop: 2 }}>{t('history.daysHigh')}</Text>
              <Text style={{ fontSize: 9, color: colors.t4, marginTop: 1 }}>{t('history.days')}</Text>
            </Card>
            <Card variant="sm" style={{ flex: 1, alignItems: 'center', ...shadows.sm }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#D94F3D' }}>{summary?.days_low ?? 0}</Text>
              <Text style={{ fontSize: 10, color: colors.t3, marginTop: 2 }}>{t('history.daysLow')}</Text>
              <Text style={{ fontSize: 9, color: colors.t4, marginTop: 1 }}>{t('history.days')}</Text>
            </Card>
          </View>

          {slotEntries.length > 0 && (
            <>
              <Text style={{ ...typography.subtitle, color: colors.t1, marginHorizontal: 16, marginBottom: 12 }}>{t('history.glucoseBySlot')}</Text>
              <Card style={{ marginHorizontal: 16, marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {slotEntries.map((slot) => (
                    <View key={slot.name} style={{ width: '30%', minWidth: 90, alignItems: 'center', paddingVertical: 10, backgroundColor: colors.bg2, borderRadius: 12 }}>
                      <Text style={{ fontSize: 18, fontWeight: '800', color: slotColor(slot.avg), fontVariant: ['tabular-nums'] }}>{formatGlucose(slot.avg, unit)}</Text>
                      <Text style={{ fontSize: 9, color: colors.t3, marginTop: 4, textAlign: 'center' }}>{slot.name}</Text>
                      <Text style={{ fontSize: 8, color: colors.t4 }}>{unit}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            </>
          )}

          <Text style={{ ...typography.subtitle, color: colors.t1, marginHorizontal: 16, marginBottom: 12 }}>{t('vitals.title')}</Text>
          {vitalsLoading ? (
            <Card style={{ marginHorizontal: 16, marginBottom: 16, alignItems: 'center', paddingVertical: 20 }}>
              <Spinner size={20} color={colors.green} />
            </Card>
          ) : vitalEntries.length === 0 ? (
            <Card style={{ marginHorizontal: 16, marginBottom: 16, paddingVertical: 18, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: colors.t4 }}>{t('vitals.noneYet')}</Text>
            </Card>
          ) : (
            visibleVitals.map((entry) => (
              <Card key={entry.id} style={{ marginHorizontal: 16, marginBottom: 10, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <Feather name="activity" size={15} color={colors.green} />
                  <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: colors.t2 }}>
                    {formatVitalTimestamp(entry.measured_at)}
                  </Text>
                  {entry.kind === 'pending' && (
                    <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 50, backgroundColor: colors.goldLight }}>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: '#9A6200' }}>{t('vitals.pendingSync')}</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    onPress={() => setEditVital(entry)}
                    disabled={deletingVitalId === entry.id}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ padding: 4 }}
                  >
                    <Feather name="edit-2" size={16} color={colors.t2} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDeleteVital(entry)}
                    disabled={deletingVitalId === entry.id}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ padding: 4, opacity: deletingVitalId === entry.id ? 0.4 : 1 }}
                  >
                    <Feather name="trash-2" size={16} color={colors.red} />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {entry.systolic != null && entry.diastolic != null && (
                    <VitalChip
                      icon="activity"
                      label={t('vitals.bloodPressure')}
                      value={`${entry.systolic}/${entry.diastolic} mmHg`}
                    />
                  )}
                  {entry.heart_rate != null && (
                    <VitalChip
                      icon="heart"
                      label={t('vitals.heartRate')}
                      value={`${entry.heart_rate} bpm`}
                    />
                  )}
                  {entry.temperature_c != null && (
                    <VitalChip
                      icon="thermometer"
                      label={t('vitals.temperature')}
                      value={`${formatTemperature(entry.temperature_c, tempUnit)} ${tempUnit}`}
                    />
                  )}
                  {entry.respiratory_rate != null && (
                    <VitalChip
                      icon="wind"
                      label={t('vitals.respiratoryRate')}
                      value={`${entry.respiratory_rate} ${t('vitals.units.breathsPerMin')}`}
                    />
                  )}
                  {entry.spo2 != null && (
                    <VitalChip
                      icon="droplet"
                      label={t('vitals.spo2')}
                      value={`${entry.spo2}%`}
                    />
                  )}
                </View>
              </Card>
            ))
          )}
          {vitalEntries.length > VITALS_PREVIEW_COUNT && (
            <TouchableOpacity
              onPress={() => setShowAllVitals((value) => !value)}
              activeOpacity={0.75}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 16, marginBottom: 16, paddingVertical: 11, borderRadius: 14, backgroundColor: colors.greenLight }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.green }}>
                {showAllVitals ? t('history.showLess') : t('history.loadMore')}
              </Text>
              <Feather name={showAllVitals ? 'chevron-up' : 'chevron-down'} size={14} color={colors.green} />
            </TouchableOpacity>
          )}

          {symptomFreq.length > 0 && (
            <>
              <Text style={{ ...typography.subtitle, color: colors.t1, marginHorizontal: 16, marginBottom: 12 }}>{t('history.symptoms')}</Text>
              <Card style={{ marginHorizontal: 16, marginBottom: 16 }}>
                {symptomFreq.slice(0, 5).map((s, i) => (
                  <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: i < Math.min(symptomFreq.length, 5) - 1 ? 1 : 0, borderBottomColor: colors.bg2 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.t1 }}>{s.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.t3, marginTop: 2 }}>{s.count} {s.count === 1 ? t('history.time') : t('history.times')}</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: s.avgSev >= 7 ? colors.red : s.avgSev >= 4 ? colors.amber : colors.green }}>{s.avgSev}</Text>
                      <Text style={{ fontSize: 9, color: colors.t4 }}>/10</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </>
          )}

          {alerts.length > 0 && (
            <>
              <Text style={{ ...typography.subtitle, color: colors.t1, marginHorizontal: 16, marginBottom: 12 }}>{t('history.alerts')}</Text>
              {alerts.map((alert) => (
                <HistoryAlertCard
                  key={alert.id}
                  alert={alert}
                  unit={unit}
                  onPress={() => router.push(`/alert-detail?id=${alert.id}`)}
                />
              ))}
            </>
          )}
        </ScrollView>
      )}

      <VitalEditModal entry={editVital} onClose={() => setEditVital(null)} onSaved={handleVitalSaved} />
    </View>
  );
}
