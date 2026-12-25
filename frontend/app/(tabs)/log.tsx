import { useState, useEffect, useCallback, useRef } from 'react';
import type { ComponentRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Animated, Easing, LayoutChangeEvent, View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Pressable } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import Button from '../../components/Button';
import { colors, spacing, borderRadius, typography, shadows } from '../../constants/theme';
import { classifyGlucose } from '../../constants/glucoseTargets';
import {
  MAX_GLUCOSE_MGDL,
  MIN_GLUCOSE_MGDL,
  clampGlucoseMgdl,
  formatGlucose,
  formatGlucoseRange,
  getValueOptions,
  glucoseStep,
  parseGlucoseInput,
  toCanonicalMgdl,
  toDisplayGlucose,
} from '../../constants/glucoseUnits';
import { useGlucoseUnit } from '../../contexts/GlucoseUnitContext';
import Spinner from '../../components/Spinner';
import { LogSkeleton } from '../../components/Skeletons';
import VitalsLogger from '../../components/VitalsLogger';
import { patientService } from '../../services/patient';
import { dbService } from '../../services/db';
import { syncService } from '../../services/sync';
import { medicationService, Medication } from '../../services/medication';
import { symptomService } from '../../services/symptom';

const symptomIcons: { iconSet: 'feather' | 'material'; icon: string; labelKey: string }[] = [
  { iconSet: 'feather', icon: 'activity', labelKey: 'symptomHeadache' },
  { iconSet: 'material', icon: 'water', labelKey: 'symptomThirst' },
  { iconSet: 'feather', icon: 'eye', labelKey: 'symptomBlurredVision' },
  { iconSet: 'material', icon: 'sleep', labelKey: 'symptomFatigue' },
  { iconSet: 'material', icon: 'foot-print', labelKey: 'symptomFootPain' },
  { iconSet: 'feather', icon: 'zap', labelKey: 'symptomWeakness' },
];

function IconRender({ item, size, color }: { item: typeof symptomIcons[0]; size: number; color: string }) {
  if (item.iconSet === 'feather') return <Feather name={item.icon as any} size={size} color={color} />;
  return <MaterialCommunityIcons name={item.icon as any} size={size} color={color} />;
}

type SymptomEntry = { name: string; severity: number };

const SHORT_SLOT_LABELS: Record<string, string> = {
  Fasting: 'Fasting',
  'Post-Breakfast': 'Post-B',
  'Pre-Lunch': 'Pre-L',
  'Post-Lunch': 'Post-L',
  'Pre-Dinner': 'Pre-D',
  Bedtime: 'Bedtime',
};

const VALUE_ITEM_HEIGHT = 44;
const VALUE_PICKER_HEIGHT = VALUE_ITEM_HEIGHT * 5;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const FLUID_EASING = Easing.bezier(0.22, 1, 0.36, 1);

export default function LogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { unit, setUnit } = useGlucoseUnit();
  const [mode, setMode] = useState<'glucose' | 'vitals'>('glucose');
  const [value, setValue] = useState(118);
  const [selectedType, setSelectedType] = useState('Pre-Dinner');
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [customSymptoms, setCustomSymptoms] = useState<SymptomEntry[]>([]);
  const [showSymptomInput, setShowSymptomInput] = useState(false);
  const [symptomInput, setSymptomInput] = useState('');
  const [severityTarget, setSeverityTarget] = useState<string | null>(null);
  const [severityTempValue, setSeverityTempValue] = useState(5);

  const [selectedMed, setSelectedMed] = useState<Medication | null>(null);
  const [showMedModal, setShowMedModal] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showValuePicker, setShowValuePicker] = useState(false);
  const [valuePickerMode, setValuePickerMode] = useState<'scroll' | 'manual'>('scroll');
  const [manualValue, setManualValue] = useState('');
  const [manualValueInvalid, setManualValueInvalid] = useState(false);
  const [pickerValue, setPickerValue] = useState(118);
  const valueScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [segmentWidth, setSegmentWidth] = useState(0);
  const modeProgress = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslateY = useRef(new Animated.Value(0)).current;
  const contentAnimation = useRef<Animated.CompositeAnimation | null>(null);

  const todayQ = useQuery({ queryKey: ['glucose', 'today'], queryFn: patientService.getTodayReadings, retry: false });
  const medsQ = useQuery({ queryKey: ['medications'], queryFn: medicationService.list, retry: false });
  const todaySlots = todayQ.data?.slots ?? [];
  const medications = medsQ.data ?? [];
  const loading = todayQ.isPending || medsQ.isPending;

  useEffect(() => {
    syncService.syncPending().catch(() => { });
  }, []);

  useEffect(() => {
    const firstUnlogged = todayQ.data?.slots.find(s => s.value == null);
    if (firstUnlogged) setSelectedType(firstUnlogged.reading_type);
  }, [todayQ.data]);

  const splitList = (s: string | null) => s ? s.split(',').map(t => t.trim()).filter(Boolean) : [];

  const parseTime = (t: string) => {
    t = t.trim();
    const isPM = t.toUpperCase().includes('PM');
    const isAM = t.toUpperCase().includes('AM');
    const clean = t.replace(/\s*[APap][Mm]\s*/g, '').trim();
    const [hStr, mStr] = clean.split(':');
    let h = parseInt(hStr, 10) || 0;
    const m = parseInt(mStr, 10) || 0;
    if (isPM && h !== 12) h += 12;
    if (isAM && h === 12) h = 0;
    return { h, m };
  };

  const formatTime = (t: string) => {
    const { h, m } = parseTime(t);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const getNearestPending = useCallback((med: Medication): { time: string; status: 'pending' | 'overdue' } | null => {
    const times = splitList(med.times);
    if (times.length === 0) return null;
    const taken = splitList(med.taken_times);
    const skipped = splitList(med.skipped_times);
    const done = new Set([...taken, ...skipped]);
    const pending = times.filter(t => !done.has(t));
    if (pending.length === 0) return null;
    const now = new Date();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    pending.sort((a, b) => {
      const { h: ah, m: am } = parseTime(a);
      const { h: bh, m: bm } = parseTime(b);
      return (ah * 60 + am) - (bh * 60 + bm);
    });
    const nearest = pending[0];
    const { h: nh, m: nm } = parseTime(nearest);
    return { time: nearest, status: (nh * 60 + nm) <= currentMin ? 'overdue' : 'pending' };
  }, []);

  const handleMedAction = async (med: Medication, time: string, action: 'taken' | 'skip') => {
    if (busyAction) return;
    const key = `${time}:${action}`;
    setBusyAction(key);
    try {
      if (action === 'taken') {
        await medicationService.markTaken(med.id, time);
      } else {
        await medicationService.markSkip(med.id, time);
      }
      queryClient.invalidateQueries({ queryKey: ['medications'] });
      setShowMedModal(false);
      setSelectedMed(null);
    } catch (err: any) {
      Alert.alert(t('common.error'), err.response?.data?.detail || t('medications.errorSave'));
    } finally {
      setBusyAction(null);
    }
  };

  const toggleSymptom = (label: string) => {
    setSelectedSymptoms((prev) => {
      const exists = prev.find(s => s.name === label);
      if (exists) return prev.filter(s => s.name !== label);
      return [...prev, { name: label, severity: 5 }];
    });
  };

  const openSeverityModal = (name: string) => {
    const entry = [...selectedSymptoms, ...customSymptoms].find(s => s.name === name);
    setSeverityTempValue(entry?.severity ?? 5);
    setSeverityTarget(name);
  };

  const saveSeverity = () => {
    if (!severityTarget) return;
    setSelectedSymptoms(prev => prev.map(s => s.name === severityTarget ? { ...s, severity: severityTempValue } : s));
    setCustomSymptoms(prev => prev.map(s => s.name === severityTarget ? { ...s, severity: severityTempValue } : s));
    setSeverityTarget(null);
  };

  const toggleCustomSymptom = (name: string) => {
    setCustomSymptoms(prev => {
      const exists = prev.find(s => s.name === name);
      if (exists) return prev.filter(s => s.name !== name);
      return [...prev, { name, severity: 5 }];
    });
  };

  const handleSave = async () => {
    setSubmitting(true);
    const allSymptoms = [...selectedSymptoms, ...customSymptoms];
    const symptomNames = allSymptoms.map(s => s.name);
    const symptomsStr = symptomNames.length > 0 ? symptomNames.join(', ') : undefined;
    const logData = {
      value,
      reading_type: selectedType,
      timestamp: new Date().toISOString(),
      symptoms: symptomsStr ?? null,
    };

    const online = await syncService.isOnline();

    if (online) {
      try {
        await patientService.logReading({ value, reading_type: selectedType, timestamp: logData.timestamp, symptoms: symptomsStr });
      } catch {
        console.log('Online save failed, saving locally');
        try {
          await dbService.saveLog(logData);
        } catch (err) {
          console.log('Failed to save locally', err);
        }
      }
      try {
        for (const s of allSymptoms) {
          await symptomService.log({ name: s.name, severity: s.severity, timestamp: new Date().toISOString() });
        }
      } catch {
        console.log('Failed to log symptoms, will retry');
      }
    } else {
      try {
        await dbService.saveLog(logData);
      } catch (err) {
        console.log('Failed to save locally', err);
      }
    }

    queryClient.invalidateQueries({ queryKey: ['glucose', 'today'] });
    queryClient.invalidateQueries({ queryKey: ['glucose', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['history'] });

    setSubmitting(false);
    router.push(`/log-success?value=${value}&reading_type=${encodeURIComponent(selectedType)}`);
  };

  const allReadingTypes = ['Fasting', 'Post-Breakfast', 'Pre-Lunch', 'Post-Lunch', 'Pre-Dinner', 'Bedtime'];
  const { status: valueStatus, target: valueTarget } = classifyGlucose(value, selectedType);
  const dangerColor = valueStatus === 'low' ? colors.red : valueStatus === 'high' ? '#D97706' : colors.green;
  const dangerBg = valueStatus === 'low' ? colors.redLight : valueStatus === 'high' ? colors.goldLight : colors.greenXlight;
  const dangerBorder = valueStatus === 'low' ? 'rgba(217,79,61,0.25)' : valueStatus === 'high' ? 'rgba(217,119,6,0.25)' : colors.greenLight;
  const displayValue = formatGlucose(value, unit);
  const valueOptions = getValueOptions(unit);
  const pickerIndex = Math.max(0, valueOptions.findIndex(item => Math.abs(item - pickerValue) < 0.001));
  const pickerCanonical = clampGlucoseMgdl(toCanonicalMgdl(pickerValue, unit));
  const pickerStatus = classifyGlucose(pickerCanonical, selectedType).status;
  const pickerDangerColor = pickerStatus === 'low' ? colors.red : pickerStatus === 'high' ? '#D97706' : colors.green;
  const supportedRangeLabel = `${formatGlucoseRange(MIN_GLUCOSE_MGDL, MAX_GLUCOSE_MGDL, unit)} ${unit}`;

  const adjustValue = (direction: 1 | -1) => {
    const nextDisplay = Math.round((toDisplayGlucose(value, unit) + direction * glucoseStep(unit)) * 10) / 10;
    setValue(clampGlucoseMgdl(toCanonicalMgdl(nextDisplay, unit)));
  };

  const openValuePicker = () => {
    const initialDisplay = toDisplayGlucose(value, unit);
    setPickerValue(initialDisplay);
    setManualValue(formatGlucose(value, unit));
    setManualValueInvalid(false);
    setValuePickerMode('scroll');
    setShowValuePicker(true);
  };

  const closeValuePicker = () => {
    setShowValuePicker(false);
  };

  const switchValuePickerMode = (nextMode: 'scroll' | 'manual') => {
    if (nextMode === valuePickerMode) return;
    if (nextMode === 'manual') {
      setManualValue(formatGlucose(toCanonicalMgdl(pickerValue, unit), unit));
      setManualValueInvalid(false);
    } else {
      const canonical = parseGlucoseInput(manualValue, unit);
      if (canonical != null) {
        setPickerValue(toDisplayGlucose(canonical, unit));
      }
    }
    setValuePickerMode(nextMode);
  };

  const handleManualValueChange = (text: string) => {
    setManualValue(text);
    setManualValueInvalid(false);
    const canonical = parseGlucoseInput(text, unit);
    if (canonical != null) {
      setPickerValue(toDisplayGlucose(canonical, unit));
    }
  };

  const confirmValuePicker = () => {
    if (valuePickerMode === 'manual') {
      const canonical = parseGlucoseInput(manualValue, unit);
      if (canonical == null) {
        setManualValueInvalid(true);
        return;
      }
      setValue(canonical);
    } else {
      setValue(clampGlucoseMgdl(toCanonicalMgdl(pickerValue, unit)));
    }
    setShowValuePicker(false);
  };

  const switchMode = (nextMode: 'glucose' | 'vitals') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    contentScrollRef.current?.scrollTo({ y: 0, animated: true });

    Animated.timing(modeProgress, {
      toValue: nextMode === 'vitals' ? 1 : 0,
      duration: 260,
      easing: FLUID_EASING,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    contentAnimation.current?.stop();
    contentOpacity.setValue(0);
    contentTranslateY.setValue(nextMode === 'vitals' ? 12 : -12);
    const animation = Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 240,
        easing: FLUID_EASING,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 300,
        easing: FLUID_EASING,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    contentAnimation.current = animation;
    animation.start();
  };

  if (loading) return <LogSkeleton />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.green, paddingTop: 52, paddingHorizontal: 24, paddingBottom: 24, flexShrink: 0 }}>
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.white }}>{t('log.title')}</Text>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            {mode === 'glucose' ? ` · ${t('log.allInUnit', { unit })}` : ''}
          </Text>
        </View>
        <View
          onLayout={(event: LayoutChangeEvent) => {
            const nextWidth = (event.nativeEvent.layout.width - 8) / 2;
            if (nextWidth > 0 && Math.abs(nextWidth - segmentWidth) > 0.5) setSegmentWidth(nextWidth);
          }}
          style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 50, padding: 4, marginBottom: 16 }}
        >
          {segmentWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 4,
                bottom: 4,
                left: 4,
                width: segmentWidth,
                borderRadius: 50,
                backgroundColor: colors.white,
                transform: [
                  {
                    translateX: modeProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, segmentWidth],
                    }),
                  },
                ],
              }}
            />
          )}
          {(['glucose', 'vitals'] as const).map((nextMode) => {
            const active = mode === nextMode;
            const label = nextMode === 'glucose' ? t('log.glucoseTab') : t('vitals.title');
            const activeLabelOpacity = nextMode === 'glucose'
              ? modeProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
              : modeProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
            return (
              <TouchableOpacity
                key={nextMode}
                onPress={() => switchMode(nextMode)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={{ flex: 1, paddingVertical: 9, borderRadius: 50, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: 'rgba(255,255,255,0.8)' }}>{label}</Text>
                  <Animated.Text style={{ position: 'absolute', fontSize: 13, fontWeight: '800', color: colors.green, opacity: activeLabelOpacity }}>
                    {label}
                  </Animated.Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <Animated.View style={{ opacity: contentOpacity, transform: [{ translateY: contentTranslateY }] }}>
          {mode === 'glucose' ? (
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {allReadingTypes.map((type, i) => {
              const slot = todaySlots.find(s => s.reading_type === type);
              const val = slot?.value;
              const status = val != null ? classifyGlucose(val, type).status : null;
              const color = status === 'high' ? '#f87171' : status === 'low' ? '#fca5a5' : status === 'normal' ? '#6ee7b7' : 'rgba(255,255,255,0.25)';
              return (
                <View key={i} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 3, alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color, fontVariant: ['tabular-nums'] }}>{val != null ? formatGlucose(val, unit) : '—'}</Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    allowFontScaling={false}
                    style={{ fontSize: 9, color: val ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.3)', marginTop: 2, width: '100%', textAlign: 'center' }}
                  >
                    {SHORT_SLOT_LABELS[type] || type}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 }}>
            <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', lineHeight: 17 }}>{t('vitals.headerHint')}</Text>
          </View>
        )}
        </Animated.View>
      </View>

      <ScrollView
        ref={contentScrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 126 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Animated.View style={{ opacity: contentOpacity, transform: [{ translateY: contentTranslateY }] }}>
        {mode === 'vitals' ? (
          <VitalsLogger />
        ) : (
          <>
        <View style={{ marginHorizontal: 16, marginBottom: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 20, ...shadows.sm, borderWidth: 1, borderColor: 'rgba(11,77,59,0.06)' }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t1, marginBottom: 14 }}>{t('log.addReading')}</Text>

          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: colors.t3, marginBottom: 10 }}>{t('log.readingType')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
            {['Fasting', 'Post-Breakfast', 'Pre-Lunch', 'Post-Lunch', 'Pre-Dinner', 'Bedtime'].map((type) => {
              const active = selectedType === type;
              const logged = todaySlots.find(s => s.reading_type === type)?.value != null;
              return (
                <TouchableOpacity
                  key={type}
                  disabled={logged}
                  onPress={() => setSelectedType(type)}
                  style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 50, backgroundColor: logged ? colors.bg2 : (active ? dangerColor : colors.bg2), opacity: logged ? 0.4 : 1 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: active ? '700' : '600', color: logged ? colors.t4 : (active ? colors.white : colors.t3) }}>{logged ? `${type} ✓` : type}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: colors.t3 }}>{t('log.valueWithUnit', { unit })}</Text>
            <View style={{ flexDirection: 'row', gap: 2, backgroundColor: colors.bg2, borderRadius: 50, padding: 3 }}>
              {(['mg/dL', 'mmol/L'] as const).map((option) => (
                <TouchableOpacity
                  key={option}
                  onPress={() => setUnit(option)}
                  style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 50, backgroundColor: unit === option ? colors.green : 'transparent' }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: unit === option ? colors.white : colors.t3 }}>{option}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={openValuePicker}
              style={{ flex: 1, backgroundColor: dangerBg, borderRadius: 20, padding: 20, alignItems: 'center', borderWidth: 2, borderColor: dangerBorder }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={{ fontSize: 48, fontWeight: '800', color: dangerColor, fontVariant: ['tabular-nums'] }}>{displayValue}</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.t3 }}>{unit}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Text style={{ fontSize: 11, color: colors.t3 }}>{t('log.normalRange')} · {formatGlucoseRange(valueTarget.low, valueTarget.high, unit)} {unit}</Text>
                <MaterialCommunityIcons name="unfold-more-horizontal" size={14} color={colors.t3} />
              </View>
            </TouchableOpacity>
            <View style={{ gap: 10 }}>
              <TouchableOpacity onPress={() => adjustValue(1)} style={{ width: 48, height: 48, backgroundColor: dangerColor, borderRadius: 12, alignItems: 'center', justifyContent: 'center', ...shadows.md }}>
                <Text style={{ fontSize: 24, color: colors.white }}>+</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => adjustValue(-1)} style={{ width: 48, height: 48, backgroundColor: colors.bg2, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24, color: colors.t2 }}>-</Text>
              </TouchableOpacity>
            </View>
          </View>

          {todaySlots.length > 0 && todaySlots.every(s => s.value != null) ? (
            <View style={{ paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.bg2, alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.t3 }}>{t('log.allLogged')}</Text>
            </View>
          ) : (
            <Button title={t('log.saveReading')} onPress={handleSave} loading={submitting} variant="primary" />
          )}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, marginBottom: 12 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.t3 }}>{t('log.anySymptoms')}</Text>
        </View>
        <View style={{ marginHorizontal: 16, marginBottom: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 20, ...shadows.sm, borderWidth: 1, borderColor: 'rgba(11,77,59,0.06)' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {symptomIcons.map((symptom) => {
              const label = t(`log.${symptom.labelKey}`);
              const entry = selectedSymptoms.find(s => s.name === label);
              const active = !!entry;
              return (
                <TouchableOpacity
                  key={symptom.labelKey}
                  onPress={() => toggleSymptom(label)}
                  onLongPress={() => active && openSeverityModal(label)}
                  style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 50, backgroundColor: active ? colors.goldLight : colors.bg2 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <IconRender item={symptom} size={16} color={active ? '#9A6200' : colors.t2} />
                    <Text style={{ fontSize: 12, fontWeight: active ? '700' : '600', color: active ? '#9A6200' : colors.t2 }}>{label}</Text>
                    {active && (
                      <View style={{ backgroundColor: '#9A6200', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: colors.white }}>{entry!.severity}</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity onPress={() => setShowSymptomInput(true)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 50, backgroundColor: colors.bg2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Feather name="plus" size={16} color={colors.t2} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.t2 }}>{t('log.more')}</Text>
              </View>
            </TouchableOpacity>
          </View>
          {customSymptoms.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.bg2 }}>
              {customSymptoms.map((s, i) => (
                <TouchableOpacity key={i} onPress={() => setCustomSymptoms(prev => prev.filter((_, idx) => idx !== i))} onLongPress={() => openSeverityModal(s.name)} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 50, backgroundColor: colors.blueLight, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#3B82F6' }}>{s.name}</Text>
                  <View style={{ backgroundColor: '#3B82F6', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: colors.white }}>{s.severity}</Text>
                  </View>
                  <Feather name="x" size={14} color="#3B82F6" />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Modal visible={showSymptomInput} animationType="slide" transparent>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
              <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingHorizontal: 24, paddingBottom: 40 }}>
                <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.bg2, alignSelf: 'center', marginBottom: 20 }} />
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.t1, marginBottom: 16 }}>{t('log.addCustomSymptom')}</Text>
                <TextInput
                  value={symptomInput}
                  onChangeText={setSymptomInput}
                  placeholder={t('log.typeSymptom')}
                  placeholderTextColor={colors.t4}
                  style={{ backgroundColor: colors.bg2, borderRadius: 14, padding: 14, fontSize: 15, color: colors.t1, marginBottom: 16 }}
                  maxLength={100}
                  autoFocus
                />
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.t3, marginBottom: 8 }}>{t('log.severity')}</Text>
                <View style={{ flexDirection: 'row', gap: 4, marginBottom: 20 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <TouchableOpacity key={n} onPress={() => setSeverityTempValue(n)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: severityTempValue === n ? colors.gold : colors.bg2, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: severityTempValue === n ? '800' : '600', color: severityTempValue === n ? colors.t1 : colors.t3 }}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity onPress={() => { setShowSymptomInput(false); setSymptomInput(''); }} style={{ flex: 1, paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.bg2, alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t2 }}>{t('common.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { if (symptomInput.trim()) { setCustomSymptoms(prev => [...prev, { name: symptomInput.trim(), severity: severityTempValue }]); setSymptomInput(''); setSeverityTempValue(5); setShowSymptomInput(false); } }} style={{ flex: 2, paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.green, alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>{t('log.add')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <Modal visible={severityTarget !== null} animationType="slide" transparent>
          <TouchableWithoutFeedback onPress={() => setSeverityTarget(null)}>
            <View style={{ flex: 1, backgroundColor: 'transparent', justifyContent: 'flex-end' }}>
              <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingHorizontal: 24, paddingBottom: 40, ...shadows.md }} onStartShouldSetResponder={() => true}>
                <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.bg2, alignSelf: 'center', marginBottom: 20 }} />
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.t1, marginBottom: 4 }}>{severityTarget}</Text>
                <Text style={{ fontSize: 13, color: colors.t3, marginBottom: 16 }}>{t('log.severity')}: {severityTempValue}/10</Text>
                <View style={{ flexDirection: 'row', gap: 4, marginBottom: 20 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <TouchableOpacity key={n} onPress={() => setSeverityTempValue(n)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: severityTempValue === n ? colors.gold : colors.bg2, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: severityTempValue === n ? '800' : '600', color: severityTempValue === n ? colors.t1 : colors.t3 }}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity onPress={saveSeverity} style={{ paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.green, alignItems: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>{t('log.done')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, marginBottom: 12 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.t3 }}>{t('log.medicationToday')}</Text>
        </View>
        {medications.length === 0 ? (
          <View style={{ marginHorizontal: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 24, ...shadows.sm, borderWidth: 1, borderColor: 'rgba(11,77,59,0.06)', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, color: colors.t4 }}>{t('log.noMedsYet')}</Text>
          </View>
        ) : (
          medications
            .map(med => {
              const nearest = getNearestPending(med);
              const count = splitList(med.times).length;
              return { med, nearest, count };
            })
            .sort((a, b) => {
              if (a.nearest && !b.nearest) return -1;
              if (!a.nearest && b.nearest) return 1;
              if (!a.nearest && !b.nearest) return 0;
              const { h: ah, m: am } = parseTime(a.nearest!.time);
              const { h: bh, m: bm } = parseTime(b.nearest!.time);
              return (ah * 60 + am) - (bh * 60 + bm);
            })
            .map(({ med, nearest, count }) => (
              <TouchableOpacity
                key={med.id}
                onPress={() => { setSelectedMed(med); setShowMedModal(true); }}
                style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.surface, borderRadius: 24, padding: 20, ...shadows.sm, borderWidth: 1, borderColor: 'rgba(11,77,59,0.06)' }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.greenLight, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <MaterialCommunityIcons name="pill" size={20} color={colors.green} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.t1 }}>{med.name} {med.dose}</Text>
                    <Text style={{ fontSize: 12, color: colors.t3, marginTop: 1 }}>{med.frequency} · {splitList(med.times).map(formatTime).join(' & ')}</Text>
                  </View>
                  {nearest ? (
                    <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 50, backgroundColor: nearest.status === 'overdue' ? '#FEE2E2' : colors.goldLight }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: nearest.status === 'overdue' ? '#DC2626' : '#9A6200' }}>{formatTime(nearest.time)}</Text>
                    </View>
                  ) : (
                    <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 50, backgroundColor: colors.greenLight }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.green }}>{t('log.allDone')}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))
        )}

        <Modal visible={showMedModal} animationType="slide" transparent>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingHorizontal: 24, paddingBottom: 40 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.bg2, alignSelf: 'center', marginBottom: 20 }} />
              {selectedMed && (
                <>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: colors.t1, marginBottom: 4 }}>{selectedMed.name} {selectedMed.dose}</Text>
                  <Text style={{ fontSize: 13, color: colors.t3, marginBottom: 20 }}>{selectedMed.frequency} · {splitList(selectedMed.times).map(formatTime).join(' & ')}</Text>
                  <View style={{ gap: 12 }}>
                    {splitList(selectedMed.times).map(time => {
                      const taken = splitList(selectedMed.taken_times).includes(time);
                      const skipped = splitList(selectedMed.skipped_times).includes(time);
                      const { h: th, m: tm } = parseTime(time);
                      const now = new Date();
                      const timePassed = (th * 60 + tm) <= (now.getHours() * 60 + now.getMinutes());
                      return (
                        <View key={time} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 16, backgroundColor: colors.bg2, borderRadius: 16 }}>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t1 }}>{formatTime(time)}</Text>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            {taken ? (
                              <View style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 50, backgroundColor: colors.greenLight }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.green }}>{t('log.taken')}</Text>
                              </View>
                            ) : skipped ? (
                              <View style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 50, backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.t4 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.t4 }}>{t('log.skipped')}</Text>
                              </View>
                            ) : !timePassed ? (
                              <View style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 50, backgroundColor: colors.amberLight }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#9A6200' }}>{t('medications.upcoming')}</Text>
                              </View>
                            ) : (
                              <>
                                <TouchableOpacity onPress={() => handleMedAction(selectedMed, time, 'taken')} disabled={busyAction !== null} style={{ minWidth: 74, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 50, alignItems: 'center', backgroundColor: colors.green }}>
                                  {busyAction === `${time}:taken` ? (
                                    <Spinner size={16} color={colors.white} />
                                  ) : (
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.white }}>{t('log.take')}</Text>
                                  )}
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => handleMedAction(selectedMed, time, 'skip')} disabled={busyAction !== null} style={{ minWidth: 74, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 50, alignItems: 'center', backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.t4 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.t2 }}>{t('log.skip')}</Text>
                                </TouchableOpacity>
                              </>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <TouchableOpacity onPress={() => setShowMedModal(false)} style={{ marginTop: 20, paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.bg2, alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t2 }}>{t('log.close')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
          </>
        )}
        </Animated.View>
      </ScrollView>

      {showValuePicker && (
        <Modal visible animationType="slide" transparent onRequestClose={closeValuePicker}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
              <Pressable
                onPress={closeValuePicker}
                style={{ flex: 1 }}
              />
              <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingHorizontal: 24, paddingBottom: 36, ...shadows.md }}>
                <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.bg2, alignSelf: 'center', marginBottom: 20 }} />
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.t1, textAlign: 'center', marginBottom: 4 }}>{t('log.valueWithUnit', { unit })}</Text>
                <Text style={{ fontSize: 12, color: colors.t3, textAlign: 'center', marginBottom: 12 }}>
                  {t('log.normalRange')} · {formatGlucoseRange(valueTarget.low, valueTarget.high, unit)} {unit}
                </Text>
                <View style={{ flexDirection: 'row', backgroundColor: colors.bg2, borderRadius: 50, padding: 3, marginBottom: 12 }}>
                  {(['scroll', 'manual'] as const).map((pickerMode) => {
                    const active = valuePickerMode === pickerMode;
                    return (
                      <TouchableOpacity
                        key={pickerMode}
                        onPress={() => switchValuePickerMode(pickerMode)}
                        activeOpacity={0.8}
                        style={{ flex: 1, paddingVertical: 7, borderRadius: 50, backgroundColor: active ? colors.green : 'transparent', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.white : colors.t3 }}>
                          {pickerMode === 'scroll' ? t('log.scrollPicker') : t('log.enterManually')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {valuePickerMode === 'scroll' ? (
                  <View style={{ height: VALUE_PICKER_HEIGHT, marginBottom: 16, overflow: 'hidden' }}>
                    <ScrollView
                      ref={valueScrollRef}
                      style={{ flex: 1 }}
                      contentOffset={{ x: 0, y: pickerIndex * VALUE_ITEM_HEIGHT }}
                      onLayout={() => {
                        valueScrollRef.current?.scrollTo({
                          y: pickerIndex * VALUE_ITEM_HEIGHT,
                          animated: false,
                        });
                      }}
                      showsVerticalScrollIndicator={false}
                      scrollEnabled
                      nestedScrollEnabled
                      bounces={false}
                      overScrollMode="never"
                      snapToInterval={VALUE_ITEM_HEIGHT}
                      snapToAlignment="start"
                      decelerationRate="fast"
                      contentContainerStyle={{ paddingVertical: VALUE_ITEM_HEIGHT * 2 }}
                      onScroll={(e) => {
                        const index = Math.min(valueOptions.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / VALUE_ITEM_HEIGHT)));
                        const next = valueOptions[index];
                        if (next !== undefined && Math.abs(next - pickerValue) > 0.001) setPickerValue(next);
                      }}
                      scrollEventThrottle={16}
                    >
                      {valueOptions.map((item) => {
                        const selected = Math.abs(item - pickerValue) < 0.001;
                        return (
                          <View key={item} style={{ height: VALUE_ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' }}>
                            <Text
                              style={{
                                fontSize: selected ? 26 : 18,
                                fontWeight: selected ? '800' : '600',
                                color: selected ? pickerDangerColor : colors.t3,
                                fontVariant: ['tabular-nums'],
                              }}
                            >
                              {unit === 'mmol/L' ? item.toFixed(1) : String(item)}
                            </Text>
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : (
                  <View style={{ height: VALUE_PICKER_HEIGHT, marginBottom: 16, justifyContent: 'center', paddingHorizontal: 16 }}>
                    <TextInput
                      value={manualValue}
                      onChangeText={handleManualValueChange}
                      placeholder={t('log.manualValuePlaceholder')}
                      placeholderTextColor={colors.t4}
                      keyboardType={unit === 'mmol/L' ? 'decimal-pad' : 'number-pad'}
                      returnKeyType="done"
                      onSubmitEditing={confirmValuePicker}
                      autoFocus
                      selectTextOnFocus
                      maxLength={6}
                      style={{
                        backgroundColor: colors.bg2,
                        borderRadius: 18,
                        paddingVertical: 18,
                        paddingHorizontal: 18,
                        fontSize: 32,
                        fontWeight: '800',
                        color: pickerDangerColor,
                        textAlign: 'center',
                        borderWidth: 2,
                        borderColor: manualValueInvalid ? colors.red : 'transparent',
                        fontVariant: ['tabular-nums'],
                      }}
                    />
                    <Text style={{ fontSize: 12, color: manualValueInvalid ? colors.red : colors.t3, textAlign: 'center', marginTop: 10 }}>
                      {manualValueInvalid
                        ? t('log.manualValueError', { range: supportedRangeLabel })
                        : supportedRangeLabel}
                    </Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity
                    onPress={closeValuePicker}
                    style={{ flex: 1, paddingVertical: 14, borderRadius: 9999, backgroundColor: colors.bg2, alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.t2 }}>{t('common.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={confirmValuePicker}
                    style={{ flex: 2, paddingVertical: 14, borderRadius: 9999, backgroundColor: pickerDangerColor, alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>{t('log.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </View>
  );
}
