// Spanish of any country counts as Spanish, and every other language as English.
export function phoneLanguage() {
  try {
    const { locale } = Intl.DateTimeFormat().resolvedOptions();
    return /^es\b/i.test(locale) ? 'es' : 'en';
  } catch (e) {
    return 'en';
  }
}
