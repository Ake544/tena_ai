import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const FLUID_EASING = Easing.bezier(0.22, 1, 0.36, 1);

interface TabItemProps {
  active: boolean;
  Icon: typeof HomeIcon;
  label: string;
  compactLabels: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}

function TabItem({ active, Icon, label, compactLabels, accessibilityLabel, onPress }: TabItemProps) {
  const activeProgress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.timing(activeProgress, {
      toValue: active ? 1 : 0,
      duration: 200,
      easing: FLUID_EASING,
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    animation.start();
    return () => animation.stop();
  }, [active, activeProgress]);

  const scale = activeProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });
  const translateY = activeProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1.5],
  });

  return (
    <TouchableOpacity
      style={styles.item}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={active ? { selected: true } : {}}
    >
      <Animated.View style={[styles.itemContent, { transform: [{ scale }, { translateY }] }]}>
        <Icon active={active} />
        {label ? (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            allowFontScaling={false}
            style={[styles.label, compactLabels && styles.labelCompact, active && styles.labelActive]}
          >
            {label}
          </Text>
        ) : null}
      </Animated.View>
    </TouchableOpacity>
  );
}

export default function BottomNav({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const compactLabels = (i18n.language || '').startsWith('af');
  const activeIndex = state.index;
  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorAnimation = useRef<Animated.CompositeAnimation | null>(null);
  const previousIndex = useRef(activeIndex);
  const [itemWidth, setItemWidth] = useState(0);

  useEffect(() => {
    if (itemWidth <= 0) return;
    const toValue = activeIndex * itemWidth;
    indicatorAnimation.current?.stop();

    if (previousIndex.current === activeIndex) {
      indicatorX.setValue(toValue);
      return;
    }

    const animation = Animated.timing(indicatorX, {
      toValue,
      duration: 260,
      easing: FLUID_EASING,
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    indicatorAnimation.current = animation;
    animation.start();
    previousIndex.current = activeIndex;

    return () => animation.stop();
  }, [activeIndex, indicatorX, itemWidth]);

  const handleRowLayout = (event: LayoutChangeEvent) => {
    const nextWidth = (event.nativeEvent.layout.width - 16) / state.routes.length;
    if (nextWidth > 0 && Math.abs(nextWidth - itemWidth) > 0.5) {
      setItemWidth(nextWidth);
    }
  };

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
        <View style={styles.row} onLayout={handleRowLayout}>
          {itemWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                {
                  width: itemWidth,
                  transform: [{ translateX: indicatorX }],
                },
              ]}
            />
          )}
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const key = route.name as Tab;
            const isActive = activeIndex === index;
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
              <TabItem
                key={route.key}
                active={isActive}
                Icon={Icon}
                label={label}
                compactLabels={compactLabels}
                accessibilityLabel={options.tabBarAccessibilityLabel || label}
                onPress={onPress}
              />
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
  indicator: {
    position: 'absolute',
    left: 8,
    top: 8,
    bottom: 8,
    borderRadius: 24,
    backgroundColor: 'rgba(11,77,59,0.10)',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 24,
  },
  itemContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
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
