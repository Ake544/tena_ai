import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  normalizeAlertLanguage,
  parseAlertLanguages,
  type AlertLanguageCode,
} from '../constants/alertLanguages';

export function useAlertLanguage(body: string) {
  const { i18n } = useTranslation();
  const sections = useMemo(() => parseAlertLanguages(body), [body]);
  const preferred = normalizeAlertLanguage(i18n.resolvedLanguage || i18n.language);
  const [selected, setSelected] = useState<AlertLanguageCode>(preferred);

  useEffect(() => {
    setSelected(preferred);
  }, [preferred]);

  const activeCode = useMemo<AlertLanguageCode>(() => {
    if (sections.some((section) => section.code === selected)) return selected;
    if (sections.some((section) => section.code === 'en')) return 'en';
    return sections[0]?.code ?? 'en';
  }, [sections, selected]);

  const active = sections.find((section) => section.code === activeCode) ?? sections[0] ?? null;

  return { sections, active, activeCode, setSelected };
}
