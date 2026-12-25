import {
  normalizeAlertLanguage,
  parseAlertLanguages,
} from '../../constants/alertLanguages';

const englishTitle = 'High (above target)';
const englishBody = 'Your glucose reading is 185 mg/dL, which is above your target.';
const afaanTitle = 'Ol’aanaa';
const afaanBody = 'Safarri sukkaara keessanii 185 mg/dL dha; kun karoora keessanii ol.';
const amharicTitle = 'ከፍተኛ (ከዒላማው በላይ)';
const amharicBody = 'የደምዎ የስኳር መጠን 185 mg/dL ሲሆን ከዒላማዎ በላይ ነው።';

describe('parseAlertLanguages', () => {
  it('splits legacy alert bodies into one section per language', () => {
    const body = `${englishTitle}

${englishBody}

In Afaan Oromo:

${afaanTitle}

${afaanBody}

${amharicTitle}

${amharicBody}`;

    const sections = parseAlertLanguages(body);

    expect(sections.map((section) => section.code)).toEqual(['en', 'am', 'af']);
    expect(sections[0]).toMatchObject({ code: 'en', title: englishTitle, text: englishBody });
    expect(sections[1]).toMatchObject({ code: 'am', title: amharicTitle, text: amharicBody });
    expect(sections[2]).toMatchObject({ code: 'af', title: afaanTitle, text: afaanBody });
  });

  it('parses bodies with explicit language markers', () => {
    const body = `Low (below target)

Your glucose reading is 58 mg/dL.

In Amharic:

${amharicTitle}

${amharicBody}

In Afaan Oromo:

${afaanTitle}

${afaanBody}`;

    const sections = parseAlertLanguages(body);

    expect(sections.map((section) => section.code)).toEqual(['en', 'am', 'af']);
    expect(sections[0].title).toBe('Low (below target)');
    expect(sections[1].text).toBe(amharicBody);
    expect(sections[2].text).toBe(afaanBody);
  });

  it('keeps single-language alert bodies as one section without a synthesized title', () => {
    const body = 'You have not taken Atorvastatin 20mg for 2+ days. Take your next dose as soon as you remember.';
    const sections = parseAlertLanguages(body);

    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({ code: 'en', title: null, text: body });
  });

  it('handles empty or missing bodies', () => {
    expect(parseAlertLanguages('')).toEqual([]);
    expect(parseAlertLanguages('   \n  ')).toEqual([]);
  });

  it('detects an Amharic-only body', () => {
    const sections = parseAlertLanguages(`${amharicTitle}\n\n${amharicBody}`);
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({ code: 'am', title: null, text: `${amharicTitle}\n\n${amharicBody}` });
  });
});

describe('normalizeAlertLanguage', () => {
  it('maps supported app languages and falls back to English', () => {
    expect(normalizeAlertLanguage('en')).toBe('en');
    expect(normalizeAlertLanguage('am')).toBe('am');
    expect(normalizeAlertLanguage('af')).toBe('af');
    expect(normalizeAlertLanguage('af-ET')).toBe('af');
    expect(normalizeAlertLanguage('fr')).toBe('en');
    expect(normalizeAlertLanguage(undefined)).toBe('en');
  });
});
