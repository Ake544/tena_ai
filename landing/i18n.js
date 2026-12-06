/**
 * Tenachin AI - Simple i18n Translation Loader
 * Usage: include this script, then call loadLanguage('amh') or loadLanguage('oro')
 */

(function() {
  'use strict';

  const translationsCache = {};
  let currentLang = 'en';

  async function loadLanguage(lang) {
    if (translationsCache[lang]) {
      applyTranslations(translationsCache[lang]);
      currentLang = lang;
      updateLangUI(lang);
      return;
    }

    try {
      const response = await fetch(`locales/${lang}.json`);
      if (!response.ok) throw new Error(`Failed to load ${lang}.json`);
      const translations = await response.json();
      translationsCache[lang] = translations;
      applyTranslations(translations);
      currentLang = lang;
      updateLangUI(lang);
    } catch (err) {
      console.error(`Failed to load language ${lang}:`, err);
      // Try to load English as fallback
      if (lang !== 'en') {
        await loadLanguage('en');
      }
    }
  }

  function applyTranslations(t) {
    // Meta tags
    updateMeta('title', t.meta.index.title);
    updateMeta('description', t.meta.index.description);
    updateMeta('keywords', t.meta.index.keywords);
    updateMeta('og:title', t.meta.index.ogTitle);
    updateMeta('og:description', t.meta.index.ogDescription);

    // Nav
    updateText('.nav-logo-name', t.nav.logo);
    updateText('.nav-links a[href="#features"]', t.nav.features);
    updateText('.nav-links a[href="#how"]', t.nav.howItWorks);
    updateText('.nav-links a[href="#who"]', t.nav.whoItsFor);
    updateText('.nav-links a[href="#faq"]', t.nav.faq);
    updateText('.nav-lang', t.nav.language);
    updateText('.nav-cta .btn', t.nav.downloadApp);

    // Hero
    updateHTML('.hero-title-amharic', t.hero.amharicTitle);
    updateHTML('.hero-title-oromo', t.hero.oromoTitle);
    updateHTML('#hero-title', t.hero.title);
    updateHTML('.hero-desc', t.hero.description);
    updateAria('.hero-actions a[aria-label*="App Store"]', t.hero.appStore);
    updateAria('.hero-actions a[aria-label*="Google Play"]', t.hero.googlePlay);
    updateAria('.hero-actions a[aria-label*="APK"]', t.hero.androidApk);
    updateHTML('.hero-actions .download-btn-apk .store-text small', t.hero.androidApkSmall);
    updateHTML('.hero-actions .download-btn-apk .store-text strong', t.hero.androidApk);
    updateText('.hero-trust-item:nth-child(1)', t.hero.trust.free);
    updateText('.hero-trust-item:nth-child(2)', t.hero.trust.offline);
    updateText('.hero-trust-item:nth-child(3)', t.hero.trust.languages);
    updateText('.hero-trust-item:nth-child(4)', t.hero.trust.noPrescriptions);

    // Stats
    t.stats.items.forEach((item, i) => {
      updateText(`.stats-grid .stat-item:nth-child(${i+1}) .stat-num`, item.number);
      updateText(`.stats-grid .stat-item:nth-child(${i+1}) .stat-label`, item.label);
    });

    // Features
    updateText('.features-header .section-eyebrow', t.features.eyebrow);
    updateText('#features-title', t.features.title);
    updateText('.features-header .section-sub', t.features.subtitle);
    t.features.items.forEach((item, i) => {
      updateText(`.features-grid .feature-card:nth-child(${i+1}) .feature-title`, item.title);
      updateText(`.features-grid .feature-card:nth-child(${i+1}) .feature-desc`, item.description);
    });

    // How it works
    updateText('#how .section-eyebrow', t.howItWorks.eyebrow);
    updateHTML('#how-title', t.howItWorks.title);
    t.howItWorks.steps.forEach((step, i) => {
      updateText(`.steps .step:nth-child(${i+1}) .step-title`, step.title);
      updateText(`.steps .step:nth-child(${i+1}) .step-desc`, step.description);
      updateText(`.steps .step:nth-child(${i+1}) .step-tag`, step.tag);
    });

    // Screenshots
    updateText('#screenshots .section-eyebrow', t.screenshots.eyebrow);
    updateHTML('#screenshots-title', t.screenshots.title);
    updateText('#screenshots .section-sub', t.screenshots.subtitle);
    t.screenshots.labels.forEach((label, i) => {
      updateText(`.screenshots-track .screenshot-item:nth-child(${i+1}) .screenshot-label`, label);
      updateAlt(`.screenshots-track .screenshot-item:nth-child(${i+1}) img`, t.screenshots.altTexts[i]);
    });

    // Who it's for
    updateText('#who .section-eyebrow', t.whoItsFor.eyebrow);
    updateHTML('#who-title', t.whoItsFor.title);
    // Patients card
    updateText('.who-card-patients .who-card-tag', t.whoItsFor.patients.tag);
    updateText('.who-card-patients .who-card-title', t.whoItsFor.patients.title);
    updateText('.who-card-patients .who-amharic', t.whoItsFor.patients.amharic);
    t.whoItsFor.patients.items.forEach((item, i) => {
      updateText(`.who-card-patients .who-list-item:nth-child(${i+1})`, item);
    });
    // Providers card
    updateText('.who-card-providers .who-card-tag', t.whoItsFor.providers.tag);
    updateText('.who-card-providers .who-card-title', t.whoItsFor.providers.title);
    t.whoItsFor.providers.items.forEach((item, i) => {
      updateText(`.who-card-providers .who-list-item:nth-child(${i+1})`, item);
    });

    // AI Explained
    updateText('#ai-explained .section-eyebrow', t.aiExplained.eyebrow);
    updateHTML('#ai-title', t.aiExplained.title);
    updateText('#ai-explained .section-sub', t.aiExplained.subtitle);
    updateText('.ai-data-row:nth-child(1) .ai-data-label', t.aiExplained.dataLabels.fasting);
    updateText('.ai-data-row:nth-child(1) .ai-data-val', t.aiExplained.dataValues.fasting);
    updateText('.ai-data-row:nth-child(2) .ai-data-label', t.aiExplained.dataLabels.postBreakfast);
    updateText('.ai-data-row:nth-child(2) .ai-data-val', t.aiExplained.dataValues.postBreakfast);
    updateText('.ai-data-row:nth-child(3) .ai-data-label', t.aiExplained.dataLabels.metforminStreak);
    updateText('.ai-data-row:nth-child(3) .ai-data-val', t.aiExplained.dataValues.metforminStreak);
    updateText('.ai-data-row:nth-child(4) .ai-data-label', t.aiExplained.dataLabels.awareness);
    updateText('.ai-data-row:nth-child(4) .ai-data-val', t.aiExplained.dataValues.awareness);
    updateText('.ai-note-text', t.aiExplained.aiNote);
    updateText('.ai-tip-label', t.aiExplained.tip.label);
    updateText('.ai-tip-text', t.aiExplained.tip.text);
    updateText('.ai-tip-fact', t.aiExplained.tip.fact);
    t.aiExplained.features.forEach((item, i) => {
      updateText(`.ai-features .ai-feature-item:nth-child(${i+1}) .ai-feature-title`, item.title);
      updateText(`.ai-features .ai-feature-item:nth-child(${i+1}) .ai-feature-desc`, item.description);
    });

    // Privacy (index section)
    updateText('#privacy .section-eyebrow', t.privacy.eyebrow);
    updateText('#privacy-title', t.privacy.title);
    t.privacy.cards.forEach((card, i) => {
      updateText(`.privacy-grid .privacy-card:nth-child(${i+1}) .privacy-title`, card.title);
      updateText(`.privacy-grid .privacy-card:nth-child(${i+1}) .privacy-desc`, card.description);
    });

    // FAQ
    updateText('#faq .section-eyebrow', t.faq.eyebrow);
    updateText('#faq-title', t.faq.title);
    updateText('#faq .section-sub', t.faq.subtitle);
    updateText('.faq-contact-title', t.faq.contactTitle);
    updateText('.faq-contact-text', t.faq.contactText);
    updateText('.faq-contact .btn', t.faq.contactButton);
    t.faq.items.forEach((item, i) => {
      updateText(`.faq-list .faq-item:nth-child(${i+1}) .faq-q`, item.question);
      updateText(`.faq-list .faq-item:nth-child(${i+1}) .faq-a-inner`, item.answer);
    });

    // CTA
    updateHTML('.cta-title', t.cta.title);
    updateText('.cta-sub', t.cta.subtitle);
    updateAria('.cta-buttons a[aria-label*="App Store"]', t.cta.appStore);
    updateAria('.cta-buttons a[aria-label*="Google Play"]', t.cta.googlePlay);
    updateAria('.cta-buttons a[aria-label*="APK"]', t.cta.androidApk);
    updateHTML('.cta-buttons .download-btn-apk .store-text small', t.cta.androidApkSmall);
    updateHTML('.cta-buttons .download-btn-apk .store-text strong', t.cta.androidApk);
    updateText('.cta-amharic', t.cta.amharic);

    // Footer
    updateText('.footer-tagline', t.footer.tagline);
    updateText('.footer-amharic', t.footer.amharic);
    updateText('.footer-col-title:nth-child(1)', t.footer.columns.app);
    updateText('.footer-col-title:nth-child(2)', t.footer.columns.about);
    updateText('.footer-col-title:nth-child(3)', t.footer.columns.legal);
    updateText('.footer-links a[href="#features"]', t.footer.links.features);
    updateText('.footer-links a[href="#how"]', t.footer.links.howItWorks);
    updateText('.footer-links a[href="#screenshots"]', t.footer.links.screenshots);
    updateText('.footer-links a[href="#cta"]', t.footer.links.download);
    updateText('.footer-links a[href="#who"]', t.footer.links.whoItsFor);
    updateText('.footer-links a[href="#ai-explained"]', t.footer.links.theAI);
    updateText('.footer-links a[href="#privacy"]', t.footer.links.privacy);
    updateText('.footer-links a[href="#faq"]', t.footer.links.faq);
    updateText('.footer-links a[href="privacy.html"]', t.footer.links.privacyPolicy);
    updateText('.footer-links a[href="terms.html"]', t.footer.links.termsOfService);
    updateText('.footer-links a[href="cookies.html"]', t.footer.links.cookiePolicy);
    updateText('.footer-links a[href="contact.html"]', t.footer.links.contact);
    updateText('.footer-copy', t.footer.copyright);
    updateText('.footer-legal a[href="privacy.html"]', t.footer.links.privacyPolicy);
    updateText('.footer-legal a[href="terms.html"]', t.footer.links.termsOfService);
    updateText('.footer-legal a[href="contact.html"]', t.footer.links.contact);
  }

  function updateText(selector, text) {
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      if (el.textContent !== text) {
        el.textContent = text;
      }
    });
  }

  function updateHTML(selector, html) {
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      if (el.innerHTML !== html) {
        el.innerHTML = html;
      }
    });
  }

  function updateAlt(selector, alt) {
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      if (el.alt !== alt) {
        el.alt = alt;
      }
    });
  }

  function updateAria(selector, label) {
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      if (el.getAttribute('aria-label') !== label) {
        el.setAttribute('aria-label', label);
      }
    });
  }

  function updateMeta(name, content) {
    const meta = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
    if (meta) meta.setAttribute('content', content);
    if (name === 'title') document.title = content;
  }

  function updateLangUI(lang) {
    const langMap = { en: 'English', am: 'አማርኛ', or: 'Afaan Oromoo' };
    const btn = document.querySelector('.nav-lang-btn');
    if (btn) btn.textContent = langMap[lang] || lang;

    // Update dropdown to hide current language
    const menu = document.querySelector('.lang-menu');
    if (menu) {
      menu.querySelectorAll('.lang-option').forEach(opt => {
        opt.style.display = opt.dataset.lang === lang ? 'none' : 'flex';
      });
    }

    // Add class for Oromo-specific responsive styles
    document.body.classList.toggle('lang-or', lang === 'or');
  }

  // Expose globally
  window.TenachinI18n = {
    loadLanguage,
    getCurrentLang: () => currentLang
  };

  // Auto-load from localStorage
  document.addEventListener('DOMContentLoaded', () => {
    const saved = localStorage.getItem('tenachin-lang') || 'en';
    loadLanguage(saved);
  });
})();