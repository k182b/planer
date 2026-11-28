// Motyw: jasny, ciemny albo zgodnie z systemem (domyślnie).
// Wybór zapisujemy też w localStorage, żeby index.html ustawił go przed narysowaniem strony (bez mrugnięcia).

const THEME_COLORS = { light: '#F6E7DC', dark: '#1A2230' };

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;

  try {
    localStorage.setItem('planer-theme', theme);
  } catch {
    // brak dostępu do localStorage — motyw i tak jest ustawiony na tę sesję
  }

  // Kolor paska systemowego (np. w Safari na iPhonie).
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  metas.forEach((m) => {
    const scheme = m.media.includes('dark') ? 'dark' : 'light';
    m.content = THEME_COLORS[theme === 'system' ? scheme : theme];
  });
}
