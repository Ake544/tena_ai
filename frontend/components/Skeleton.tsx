import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  DimensionValue,
  Easing,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const SkeletonContext = createContext<Animated.Value | null>(null);

const TONES = {
  default: {
    base: '#DDE9E3',
    shimmer: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'] as const,
  },
  onGreen: {
    base: 'rgba(255,255,255,0.16)',
    shimmer: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)'] as const,
  },
};

export function SkeletonProvider({ children }: { children: React.ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    let animation: Animated.CompositeAnimation | null = null;

    const start = (reduceMotion: boolean) => {
      if (!mounted || reduceMotion) return;
      animation = Animated.loop(
        Animated.timing(progress, {
          toValue: 1,
          duration: 1200,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      animation.start();
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then(start)
      .catch(() => start(false));

    return () => {
      mounted = false;
      animation?.stop();
      progress.stopAnimation();
    };
  }, [progress]);

  return <SkeletonContext.Provider value={progress}>{children}</SkeletonContext.Provider>;
}

type SkeletonBlockProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  tone?: keyof typeof TONES;
};

export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius = 8,
  style,
  tone = 'default',
}: SkeletonBlockProps) {
  const progress = useContext(SkeletonContext);
  const [blockWidth, setBlockWidth] = useState(0);
  const palette = TONES[tone];

  const translateX = progress
    ? progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-blockWidth * 0.7, blockWidth],
      })
    : 0;

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const nextWidth = e.nativeEvent.layout.width;
        setBlockWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      }}
      style={[
        styles.block,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: palette.base,
        },
        style,
      ]}
    >
      {progress && blockWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: Math.max(blockWidth * 0.55, 24),
            transform: [{ translateX }],
          }}
        >
          <LinearGradient
            colors={[...palette.shimmer]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

type SkeletonTextProps = {
  lines?: number;
  width?: DimensionValue;
  widths?: DimensionValue[];
  height?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  tone?: keyof typeof TONES;
};

export function SkeletonText({
  lines = 1,
  width = '100%',
  widths,
  height = 12,
  gap = 7,
  style,
  tone = 'default',
}: SkeletonTextProps) {
  const resolvedWidths =
    widths ??
    Array.from({ length: lines }, (_, i) =>
      lines > 1 && i === lines - 1 ? '62%' : width,
    );

  return (
    <View style={[{ gap }, style]}>
      {resolvedWidths.map((lineWidth, i) => (
        <SkeletonBlock key={i} width={lineWidth} height={height} radius={6} tone={tone} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    overflow: 'hidden',
  },
});
