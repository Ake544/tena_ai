import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useTranslation } from 'react-i18next';
import Svg, { Path, Circle, Line, Polyline } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';

type Tab = 'home' | 'log' | 'tips' | 'history' | 'profile';

const tabKeys: Tab[] = ['home', 'log', 'tips', 'history', 'profile'];

const iconSize = 22;
const strokeWidth = 1.8;

function HomeIcon({ active }: { active: boolean }) {
  const stroke = active ? colors.green : colors.t3;
  return (
    <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Polyline points="9 22 9 12 15 12 15 22" />
    </Svg>
  );
}

function LogIcon({ active }: { active: boolean }) {
  const stroke = active ? colors.green : colors.t3;
  return (
    <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9" />
      <Line x1="12" y1="8" x2="12" y2="16" />
      <Line x1="8" y1="12" x2="16" y2="12" />
    </Svg>
  );
}

function TipsIcon({ active }: { active: boolean }) {
  const stroke = active ? colors.green : colors.t3;
  return (
    <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="10" />
      <Path d="M12 8v4l3 3" />
    </Svg>
  );
}

function HistoryIcon({ active }: { active: boolean }) {
  const stroke = active ? colors.green : colors.t3;
  return (
    <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </Svg>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  const stroke = active ? colors.green : colors.t3;
  return (
    <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <Circle cx="12" cy="7" r="4" />
    </Svg>
  );
}

const iconComponents: Record<Tab, typeof HomeIcon> = {
  home: HomeIcon,
  log: LogIcon,
  tips: TipsIcon,
  history: HistoryIcon,
  profile: ProfileIcon,
};

export default function BottomNav({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const compactLabels = (i18n.language || '').startsWith('af');

  return (
    <View pointerEvents="box-none" style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.shell}>
        <BlurView
          intensity={65}
          tint="light"
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : 'none'}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.tint} />
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const key = route.name as Tab;
            const isActive = state.index === index;
            const Icon = iconComponents[key];
            const label = tabKeys.includes(key) ? t(`tabs.${key}`) : '';

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isActive && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                style={[styles.item, isActive && styles.itemActive]}
                onPress={onPress}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={options.tabBarAccessibilityLabel || label}
                accessibilityState={isActive ? { selected: true } : {}}
              >
                <Icon active={isActive} />
                {label ? (
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    allowFontScaling={false}
                    style={[styles.label, compactLabels && styles.labelCompact, isActive && styles.labelActive]}
                  >
                    {label}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
    zIndex: 50,
  },
  shell: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 14,
  },
  tint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 24,
  },
  itemActive: {
    backgroundColor: 'rgba(11,77,59,0.10)',
  },
  label: {
    width: '100%',
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.t3,
  },
  labelCompact: {
    fontSize: 9,
    letterSpacing: -0.2,
  },
  labelActive: {
    color: colors.green,
  },
});
