import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { TemperatureUnit } from '../constants/vitals';
import { storageService } from '../services/storage';

interface TemperatureUnitContextValue {
  tempUnit: TemperatureUnit;
  setTempUnit: (unit: TemperatureUnit) => Promise<void>;
}

const TemperatureUnitContext = createContext<TemperatureUnitContextValue>({
  tempUnit: '°C',
  setTempUnit: async () => {},
});

export function TemperatureUnitProvider({ children }: { children: ReactNode }) {
  const [tempUnit, setTempUnitState] = useState<TemperatureUnit>('°C');
  const userChangedRef = useRef(false);

  useEffect(() => {
    let active = true;
    storageService.getTemperatureUnit()
      .then((saved) => {
        if (!active || userChangedRef.current) return;
        if (saved === '°C' || saved === '°F') setTempUnitState(saved);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const setTempUnit = useCallback(async (next: TemperatureUnit) => {
    userChangedRef.current = true;
    setTempUnitState(next);
    try {
      await storageService.setTemperatureUnit(next);
    } catch {}
  }, []);

  const value = useMemo(() => ({ tempUnit, setTempUnit }), [tempUnit, setTempUnit]);

  return <TemperatureUnitContext.Provider value={value}>{children}</TemperatureUnitContext.Provider>;
}

export function useTemperatureUnit() {
  return useContext(TemperatureUnitContext);
}
