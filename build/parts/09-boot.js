(function boot() {
  try { loadSession(); } catch (e) { }
  try { load(); } catch (e) { S = seed(); }
  document.documentElement.lang = SES.lang === 'en' ? 'en' : 'gu';
  wireEvents(); lockBoot(); render(); I18N.sync();
})();
