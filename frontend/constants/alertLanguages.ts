export type AlertLanguageCode = 'en' | 'am' | 'af';

export interface AlertLanguageOption {
  code: AlertLanguageCode;
  labelKey: string;
}

export const ALERT_LANGUAGES: AlertLanguageOption[] = [
  { code: 'en', labelKey: 'profile.english' },
  { code: 'am', labelKey: 'profile.amharic' },
  { code: 'af', labelKey: 'profile.afaanOromo' },
];

export interface AlertLanguageSection {
  code: AlertLanguageCode;
  title: string | null;
  text: string;
  raw: string;
}

const MARKER_REGEX = /^in\s+(english|amharic|afaan\s+oromo|oromo)\s*:\s*$/i;
const ETHIOPIC_LINE_START = /^[\u1200-\u137F]/;

function languageFromMarker(line: string): AlertLanguageCode | null {
  const match = line.trim().match(MARKER_REGEX);
  if (!match) return null;
  const name = match[1].toLowerCase().replace(/\s+/g, ' ');
  if (name === 'amharic') return 'am';
  if (name === 'afaan oromo' || name === 'oromo') return 'af';
  return 'en';
}

export function normalizeAlertLanguage(language?: string | null): AlertLanguageCode {
  const code = (language ?? '').split('-')[0].toLowerCase();
  if (code === 'am' || code === 'af') return code;
  return 'en';
}

interface LanguageBucket {
  code: AlertLanguageCode;
  lines: string[];
}

function splitTitleAndText(raw: string, hasMultipleLanguages: boolean): Pick<AlertLanguageSection, 'title' | 'text'> {
  if (!hasMultipleLanguages) return { title: null, text: raw };
  const firstBreak = raw.indexOf('\n');
  if (firstBreak === -1) return { title: null, text: raw };
  const firstLine = raw.slice(0, firstBreak).trim();
  const rest = raw.slice(firstBreak + 1).trim();
  if (!firstLine || !rest || firstLine.length > 120) return { title: null, text: raw };
  return { title: firstLine, text: rest };
}

export function parseAlertLanguages(body: string): AlertLanguageSection[] {
  const normalized = (body ?? '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const buckets: LanguageBucket[] = [];
  let current: LanguageBucket = { code: 'en', lines: [] };
  buckets.push(current);

  const startBucket = (code: AlertLanguageCode) => {
    current = { code, lines: [] };
    buckets.push(current);
  };

  for (const line of normalized.split('\n')) {
    const marker = languageFromMarker(line);
    if (marker) {
      if (current.lines.some((entry) => entry.trim().length > 0)) {
        startBucket(marker);
      } else {
        current.code = marker;
      }
      continue;
    }

    // Legacy alert bodies store the Amharic section without an "In Amharic:" header.
    if (current.code !== 'am' && ETHIOPIC_LINE_START.test(line.trim())) {
      if (current.lines.some((entry) => entry.trim().length > 0)) {
        startBucket('am');
      } else {
        current.code = 'am';
      }
    }
    current.lines.push(line);
  }

  const merged = new Map<AlertLanguageCode, string[]>();
  for (const bucket of buckets) {
    const raw = bucket.lines.join('\n').trim();
    if (!raw) continue;
    const existing = merged.get(bucket.code);
    if (existing) {
      existing.push(raw);
    } else {
      merged.set(bucket.code, [raw]);
    }
  }

  const hasMultipleLanguages = merged.size > 1;
  const sections: AlertLanguageSection[] = [];
  for (const option of ALERT_LANGUAGES) {
    const parts = merged.get(option.code);
    if (!parts || parts.length === 0) continue;
    const raw = parts.join('\n\n');
    sections.push({
      code: option.code,
      raw,
      ...splitTitleAndText(raw, hasMultipleLanguages),
    });
  }
  return sections;
}
