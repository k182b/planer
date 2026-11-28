// Daty zawsze w lokalnej strefie czasowej użytkownika (nie w UTC).
// Format zapisu dnia: 'YYYY-MM-DD'.

const pad = (n) => String(n).padStart(2, '0');

export const DAY_NAMES = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
export const DAY_SHORT = ['Nd', 'Pn', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob'];
export const MONTHS_GEN = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];

/** Date → 'YYYY-MM-DD' w lokalnej strefie. */
export function toKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 'YYYY-MM-DD' → Date (północ czasu lokalnego). */
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey() {
  return toKey(new Date());
}

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Poniedziałek tygodnia, w którym jest dany dzień. */
export function weekStart(key) {
  const d = fromKey(key);
  const offset = (d.getDay() + 6) % 7; // pn=0 … nd=6
  d.setDate(d.getDate() - offset);
  return toKey(d);
}

export function weekDays(key) {
  const start = weekStart(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** np. „Sobota, 28 listopada” */
export function formatLong(key) {
  const d = fromKey(key);
  const name = DAY_NAMES[d.getDay()];
  return `${name[0].toUpperCase()}${name.slice(1)}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
}

/** np. „28 listopada 2026” (rok tylko gdy inny niż bieżący) */
export function formatDate(key) {
  const d = fromKey(key);
  const thisYear = new Date().getFullYear();
  const base = `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
  return d.getFullYear() === thisYear ? base : `${base} ${d.getFullYear()}`;
}

/** np. „23–29 listopada” albo „30 listopada – 6 grudnia” */
export function formatRange(startKey, endKey) {
  const a = fromKey(startKey);
  const b = fromKey(endKey);
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} ${MONTHS_GEN[b.getMonth()]}`;
  return `${a.getDate()} ${MONTHS_GEN[a.getMonth()]} – ${b.getDate()} ${MONTHS_GEN[b.getMonth()]}`;
}
