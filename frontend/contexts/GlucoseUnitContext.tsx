import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { GlucoseUnit } from '../constants/glucoseUnits';
import { storageService } from '../services/storage';

interface GlucoseUnitContextValue {
  unit: GlucoseUnit;
  setUnit: (unit: GlucoseUnit) => Promise<void>;
}

const GlucoseUnitContext = createContext<GlucoseUnitContextValue>({
  unit: 'mg/dL',
  setUnit: async () => {},
});

export function GlucoseUnitProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<GlucoseUnit>('mg/dL');
  const userChangedRef = useRef(false);

  useEffect(() => {
    let active = true;
    storageService.getUnits()
      .then((saved) => {
        if (!active || userChangedRef.current) return;
        if (saved === 'mg/dL' || saved === 'mmol/L') setUnitState(saved);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const setUnit = useCallback(async (next: GlucoseUnit) => {
    userChangedRef.current = true;
    setUnitState(next);
    try {
      await storageService.setUnits(next);
    } catch {}
  }, []);

  const value = useMemo(() => ({ unit, setUnit }), [unit, setUnit]);

  return <GlucoseUnitContext.Provider value={value}>{children}</GlucoseUnitContext.Provider>;
}

export function useGlucoseUnit() {
  return useContext(GlucoseUnitContext);
}
