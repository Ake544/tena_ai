export type GlucoseStatus = 'low' | 'normal' | 'high';

export interface GlucoseTarget {
  low: number;
  high: number;
  labelKey: 'fastingPreMeal' | 'postMeal' | 'bedtime';
}

export function getGlucoseTarget(readingType?: string | null): GlucoseTarget {
  switch (readingType) {
    case 'Post-Breakfast':
    case 'Post-Lunch':
      return { low: 70, high: 180, labelKey: 'postMeal' };
    case 'Bedtime':
      return { low: 70, high: 150, labelKey: 'bedtime' };
    case 'Fasting':
    case 'Pre-Lunch':
    case 'Pre-Dinner':
    default:
      return { low: 70, high: 130, labelKey: 'fastingPreMeal' };
  }
}

export function classifyGlucose(value: number, readingType?: string | null): { status: GlucoseStatus; target: GlucoseTarget } {
  const target = getGlucoseTarget(readingType);
  if (value < target.low) return { status: 'low', target };
  if (value > target.high) return { status: 'high', target };
  return { status: 'normal', target };
}
