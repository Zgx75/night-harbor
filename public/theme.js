(() => {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const nightColor = themeColor.content;
  const storageKey = 'night-harbor-theme-preference';
  const preferenceInput = 'input[name="theme-preference"]';
  let timer;

  function syncTheme() {
    let theme = root.dataset.themePreference;
    clearTimeout(timer);
    if (theme === 'auto') {
      const now = new Date();
      const hour = now.getHours();
      theme = hour >= 7 && hour < 19 ? 'light' : 'dark';
      // Align to the local minute and re-read the clock in case the device time has changed.
      timer = setTimeout(syncTheme, 60_000 - now.getSeconds() * 1_000 - now.getMilliseconds());
    }

    if (root.dataset.theme !== theme) {
      root.dataset.theme = theme;
      themeColor.content = theme === 'light' ? '#edf3fa' : nightColor;
    }
  }

  function applyPreference(value) {
    const preference = value === 'dark' || value === 'light' ? value : 'auto';
    root.dataset.themePreference = preference;
    const selected = document.querySelector(`${preferenceInput}[value="${preference}"]`);
    if (selected) selected.checked = true;
    syncTheme();
  }

  let storage, savedPreference;
  try {
    storage = window.localStorage;
    savedPreference = storage.getItem(storageKey);
  } catch { /* Storage can be disabled. */ }
  applyPreference(savedPreference);

  document.addEventListener('change', ({ target }) => {
    if (!target.matches(preferenceInput)) return;
    applyPreference(target.value);
    try { storage?.setItem(storageKey, root.dataset.themePreference); } catch { /* Keep this page's choice. */ }
  });
  window.addEventListener('storage', event => {
    if (storage && event.storageArea === storage && (event.key === storageKey || event.key === null)) {
      applyPreference(event.newValue);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncTheme();
  });
  window.addEventListener('pageshow', syncTheme);
  window.addEventListener('focus', syncTheme);
})();
