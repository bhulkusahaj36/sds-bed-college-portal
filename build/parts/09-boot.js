(function boot() {
  try { loadSession(); } catch (e) { }
  document.documentElement.lang = SES.lang === 'en' ? 'en' : 'gu';
  loadCached(); wireEvents(); render(); loadContent();
})();
