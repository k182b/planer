// Logika danych aplikacji: koszyki, pozycje, plan, ustawienia.
// Widoki korzystają tylko z tego modułu (nie z store.js bezpośrednio).

import * as store from './store.js';
import { DEFAULT_BASKETS } from './seed.js';
import { todayKey } from './dates.js';

export const SECTIONS = [
  { id: 'activity', name: 'Codzienna aktywność' },
  { id: 'self', name: 'Czas dla siebie' },
  { id: 'sleep', name: 'Sen' },
];

export const DEFAULT_SETTINGS = {
  hintEnabled: true,
  hintLimit: 6,
  theme: 'system', // 'light' | 'dark' | 'system'
  backupReminderDays: 14, // 0 = wyłączone
};

export const BACKUP_REMINDER_OPTIONS = [7, 14, 30, 0];

// ---------- powiadamianie widoków o zmianach ----------

const listeners = new Set();

/** Zarejestruj funkcję wywoływaną po każdej zmianie danych. Zwraca funkcję wyrejestrowania. */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn();
}

/** Poproś widoki o przerysowanie (np. po zmianie stanu interfejsu, nie danych). */
export function notify() {
  emit();
}

// ---------- pomocniki ----------

/** Unikalny identyfikator (działa też bez HTTPS, gdzie crypto.randomUUID bywa niedostępne). */
export function newId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function' && globalThis.isSecureContext) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Rosnący znacznik czasu: dwie pozycje dodane w tej samej milisekundzie nie zamienią się miejscami.
let lastStamp = 0;
function stamp() {
  const now = Date.now();
  lastStamp = now > lastStamp ? now : lastStamp + 1;
  return lastStamp;
}

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
const alive = (r) => !r.deletedAt;

// ---------- start ----------

export async function init() {
  await store.openDB();
  store.requestPersistence();
  const seeded = await store.get('meta', 'seeded');
  if (!seeded) await seed();
  // Data pierwszego użycia — od niej liczymy pierwszą przypominajkę o kopii.
  if (!(await store.get('meta', 'firstUseAt'))) await store.put('meta', { key: 'firstUseAt', value: Date.now() });
}

async function seed() {
  const now = Date.now();
  const ops = [];
  DEFAULT_BASKETS.forEach((b, i) => {
    const basketId = newId();
    ops.push({
      store: 'baskets',
      put: {
        id: basketId,
        name: b.name,
        emoji: b.emoji,
        color: b.color,
        description: b.description,
        defaultRepeatable: b.defaultRepeatable,
        order: i,
        deletedAt: null,
      },
    });
    b.examples.forEach((title, j) => {
      ops.push({
        store: 'items',
        put: {
          id: newId(),
          basketId,
          title,
          note: '',
          repeatable: b.defaultRepeatable,
          createdAt: now + j, // zachowuje kolejność przykładów
          completedAt: null,
          example: true,
          deletedAt: null,
        },
      });
    });
  });
  ops.push({ store: 'meta', put: { key: 'seeded', value: true } });
  ops.push({ store: 'meta', put: { key: 'settings', value: { ...DEFAULT_SETTINGS } } });
  await store.batch(ops);
}

// ---------- ustawienia ----------

export async function getSettings() {
  const rec = await store.get('meta', 'settings');
  return { ...DEFAULT_SETTINGS, ...(rec?.value || {}) };
}

export async function updateSettings(patch) {
  const current = await getSettings();
  await store.put('meta', { key: 'settings', value: { ...current, ...patch } });
  emit();
}

// ---------- koszyki ----------

export async function getBaskets() {
  return (await store.getAll('baskets')).filter(alive).sort(byOrder);
}

/** Wszystkie koszyki, także usunięte (do wyświetlania historii planu). */
export async function getBasketMap() {
  const all = await store.getAll('baskets');
  return new Map(all.map((b) => [b.id, b]));
}

export async function addBasket({ name, emoji, color, description = '', defaultRepeatable = false }) {
  const baskets = await getBaskets();
  const order = baskets.length ? Math.max(...baskets.map((b) => b.order)) + 1 : 0;
  const basket = {
    id: newId(),
    name: name.trim(),
    emoji: emoji.trim() || '🧺',
    color,
    description: description.trim(),
    defaultRepeatable: !!defaultRepeatable,
    order,
    deletedAt: null,
  };
  await store.put('baskets', basket);
  emit();
  return basket;
}

export async function updateBasket(id, patch) {
  const basket = await store.get('baskets', id);
  if (!basket) return;
  await store.put('baskets', { ...basket, ...patch });
  emit();
}

/** Przesuwa koszyk o jedno miejsce w górę (-1) lub w dół (+1). */
export async function moveBasket(id, dir) {
  const baskets = await getBaskets();
  const i = baskets.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= baskets.length) return;
  [baskets[i], baskets[j]] = [baskets[j], baskets[i]];
  await store.putMany('baskets', baskets.map((b, k) => ({ ...b, order: k })));
  emit();
}

/**
 * Usuwa koszyk razem z jego pozycjami (miękko) i ich przyszłymi wpisami w planie.
 * Zwraca dane potrzebne do cofnięcia.
 */
export async function deleteBasket(id) {
  const basket = await store.get('baskets', id);
  if (!basket) return null;
  const now = Date.now();
  const items = (await store.getAllByIndex('items', 'basketId', id)).filter(alive);
  const futureEntries = [];
  for (const item of items) futureEntries.push(...(await futureEntriesOf(item.id)));
  await store.batch([
    { store: 'baskets', put: { ...basket, deletedAt: now } },
    ...items.map((it) => ({ store: 'items', put: { ...it, deletedAt: now } })),
    ...futureEntries.map((e) => ({ store: 'plan', delete: e.id })),
  ]);
  emit();
  return { basket, items, entries: futureEntries };
}

export async function restoreBasket(undo) {
  if (!undo) return;
  await store.batch([
    { store: 'baskets', put: { ...undo.basket, deletedAt: null } },
    ...undo.items.map((it) => ({ store: 'items', put: { ...it, deletedAt: null } })),
    ...undo.entries.map((e) => ({ store: 'plan', put: e })),
  ]);
  emit();
}

// ---------- pozycje ----------

/** Wpisy planu od dziś, jeszcze nieodhaczone (te znikają przy usuwaniu pozycji). */
async function futureEntriesOf(itemId) {
  const today = todayKey();
  const entries = await store.getAllByIndex('plan', 'itemId', itemId);
  return entries.filter((e) => e.date >= today && !e.done);
}

/** Czy pozycja ma aktywny (nieodhaczony) wpis w planie. */
async function activeItemIds() {
  const entries = await store.getAll('plan');
  return new Set(entries.filter((e) => !e.done).map((e) => e.itemId));
}

/**
 * Pozycje widoczne w koszyku (reguła 1):
 * powtarzalne zawsze; jednorazowe tylko gdy nie są zaplanowane i nie są wykonane.
 */
export async function getVisibleItems(basketId) {
  const [items, planned] = await Promise.all([
    store.getAllByIndex('items', 'basketId', basketId),
    activeItemIds(),
  ]);
  return items
    .filter(alive)
    .filter((it) => it.repeatable || (!it.completedAt && !planned.has(it.id)))
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** Wykonane pozycje jednorazowe — historia „Zrobione”, najnowsze na górze. */
export async function getDoneItems(basketId) {
  const items = await store.getAllByIndex('items', 'basketId', basketId);
  return items
    .filter(alive)
    .filter((it) => !it.repeatable && it.completedAt)
    .sort((a, b) => b.completedAt - a.completedAt);
}

export async function getItem(id) {
  return store.get('items', id);
}

export async function addItem(basketId, title) {
  const basket = await store.get('baskets', basketId);
  const item = {
    id: newId(),
    basketId,
    title: title.trim(),
    note: '',
    repeatable: !!basket?.defaultRepeatable,
    createdAt: stamp(),
    completedAt: null,
    deletedAt: null,
  };
  await store.put('items', item);
  emit();
  return item;
}

export async function updateItem(id, patch) {
  const item = await store.get('items', id);
  if (!item) return;
  await store.put('items', { ...item, ...patch });
  emit();
}

/** Ile przyszłych wpisów w planie zniknie razem z pozycją (do treści potwierdzenia). */
export async function countFutureEntries(itemId) {
  return (await futureEntriesOf(itemId)).length;
}

/** Usuwa pozycję (miękko) i jej przyszłe wpisy w planie (reguła 5). Zwraca dane do cofnięcia. */
export async function deleteItem(id) {
  const item = await store.get('items', id);
  if (!item) return null;
  const entries = await futureEntriesOf(id);
  await store.batch([
    { store: 'items', put: { ...item, deletedAt: Date.now() } },
    ...entries.map((e) => ({ store: 'plan', delete: e.id })),
  ]);
  emit();
  return { item, entries };
}

export async function restoreItem(undo) {
  if (!undo) return;
  await store.batch([
    { store: 'items', put: { ...undo.item, deletedAt: null } },
    ...undo.entries.map((e) => ({ store: 'plan', put: e })),
  ]);
  emit();
}

/** Usuwa przykładowe pozycje, które nie zostały jeszcze użyte w planie. */
export async function clearExamples() {
  const [items, entries] = await Promise.all([store.getAll('items'), store.getAll('plan')]);
  const used = new Set(entries.map((e) => e.itemId));
  const now = Date.now();
  const toRemove = items.filter((it) => it.example && alive(it) && !used.has(it.id) && !it.completedAt);
  await store.batch(toRemove.map((it) => ({ store: 'items', put: { ...it, deletedAt: now } })));
  emit();
  return toRemove; // lista do cofnięcia
}

/** Liczba przykładowych pozycji, które „Wyczyść przykłady” by usunęło. */
export async function countExamples() {
  const [items, entries] = await Promise.all([store.getAll('items'), store.getAll('plan')]);
  const used = new Set(entries.map((e) => e.itemId));
  return items.filter((it) => it.example && alive(it) && !used.has(it.id) && !it.completedAt).length;
}

export async function restoreItems(items) {
  await store.batch(items.map((it) => ({ store: 'items', put: { ...it, deletedAt: null } })));
  emit();
}

// ---------- plan dnia ----------

const SECTION_IDS = SECTIONS.map((s) => s.id);

/** Wszystkie wpisy z podanych dni. */
export async function getEntriesForDates(dates) {
  const lists = await Promise.all(dates.map((d) => store.getAllByIndex('plan', 'date', d)));
  return lists.flat();
}

/**
 * Plan jednego dnia: { activity: [...], self: [...], sleep: [...] }.
 * Każdy wpis ma dołączone `item` i `basket` (także usunięte — do historii).
 */
export async function getDayPlan(date) {
  return (await getPlanForDates([date]))[date];
}

/** Plan dla wielu dni: { 'YYYY-MM-DD': { activity, self, sleep } }. */
export async function getPlanForDates(dates) {
  const [entries, items, basketMap] = await Promise.all([
    getEntriesForDates(dates),
    store.getAll('items'),
    getBasketMap(),
  ]);
  const itemMap = new Map(items.map((it) => [it.id, it]));
  const result = {};
  for (const d of dates) result[d] = { activity: [], self: [], sleep: [] };
  for (const e of entries) {
    const item = itemMap.get(e.itemId);
    if (!item) continue;
    const basket = basketMap.get(item.basketId);
    const section = SECTION_IDS.includes(e.section) ? e.section : 'activity';
    result[e.date][section].push({ ...e, item, basket });
  }
  for (const d of dates) for (const s of SECTION_IDS) result[d][s].sort(byOrder);
  return result;
}

async function sectionEntries(date, section, excludeId) {
  const entries = await store.getAllByIndex('plan', 'date', date);
  return entries.filter((e) => e.section === section && e.id !== excludeId).sort(byOrder);
}

function withOrder(list) {
  return list.map((e, i) => ({ store: 'plan', put: { ...e, order: i } }));
}

/** Wrzuca pozycję do sekcji dnia (na podaną pozycję w kolejności, domyślnie na koniec). */
export async function addEntry(itemId, date, section, index = Infinity) {
  const list = await sectionEntries(date, section);
  const entry = { id: newId(), itemId, date, section, done: false, doneAt: null, order: 0 };
  list.splice(Math.min(index, list.length), 0, entry);
  await store.batch(withOrder(list));
  emit();
  return entry;
}

/** Przenosi wpis do innej sekcji / dnia / miejsca w kolejności. */
export async function moveEntry(entryId, date, section, index = Infinity) {
  const entry = await store.get('plan', entryId);
  if (!entry) return;
  const ops = [];
  const sameList = entry.date === date && entry.section === section;
  if (!sameList) {
    ops.push(...withOrder(await sectionEntries(entry.date, entry.section, entryId)));
  }
  const target = await sectionEntries(date, section, entryId);
  target.splice(Math.min(index, target.length), 0, { ...entry, date, section });
  ops.push(...withOrder(target));
  await store.batch(ops);
  emit();
}

/** Zdejmuje wpis z planu (pozycja jednorazowa wraca do koszyka). Zwraca dane do cofnięcia. */
export async function removeEntry(entryId) {
  const entry = await store.get('plan', entryId);
  if (!entry) return null;
  const item = await store.get('items', entry.itemId);
  const ops = [{ store: 'plan', delete: entryId }];
  if (item && !item.repeatable && entry.done) {
    ops.push({ store: 'items', put: { ...item, completedAt: null } });
  }
  await store.batch(ops);
  emit();
  return { entry, item };
}

export async function restoreEntry(undo) {
  if (!undo) return;
  const ops = [{ store: 'plan', put: undo.entry }];
  if (undo.item) ops.push({ store: 'items', put: undo.item });
  await store.batch(ops);
  emit();
}

/** Odhacza / odznacza wpis. Dla pozycji jednorazowej ustawia też `completedAt` (reguła 2). */
export async function setEntryDone(entryId, done) {
  const entry = await store.get('plan', entryId);
  if (!entry) return;
  const doneAt = done ? Date.now() : null;
  const ops = [{ store: 'plan', put: { ...entry, done: !!done, doneAt } }];
  const item = await store.get('items', entry.itemId);
  if (item && !item.repeatable) {
    ops.push({ store: 'items', put: { ...item, completedAt: doneAt } });
  }
  await store.batch(ops);
  emit();
}

// ---------- reguły dat ----------

/**
 * Reguła 3: nieodhaczone wpisy pozycji jednorazowych z minionych dni wracają do koszyka
 * (usuwamy wpis — pozycja znów jest widoczna w koszyku).
 * Reguła 4: wpisy pozycji powtarzalnych zostają w historii dnia.
 * Zwraca liczbę pozycji, które wróciły.
 */
export async function returnPastUndone() {
  const today = todayKey();
  const [past, items] = await Promise.all([
    store.getAllByIndex('plan', 'date', IDBKeyRange.upperBound(today, true)),
    store.getAll('items'),
  ]);
  const itemMap = new Map(items.map((it) => [it.id, it]));
  const toReturn = past.filter((e) => {
    if (e.done) return false;
    const item = itemMap.get(e.itemId);
    return !item || !item.repeatable;
  });
  if (!toReturn.length) return 0;
  await store.batch(toReturn.map((e) => ({ store: 'plan', delete: e.id })));
  emit();
  return new Set(toReturn.filter((e) => itemMap.get(e.itemId) && !itemMap.get(e.itemId).deletedAt).map((e) => e.itemId)).size;
}

// ---------- kopia zapasowa (eksport / import JSON) ----------

const BACKUP_APP = 'planer-koszyki';
const BACKUP_FORMAT = 1;

export async function exportAll() {
  const [baskets, items, plan, settings] = await Promise.all([
    store.getAll('baskets'),
    store.getAll('items'),
    store.getAll('plan'),
    getSettings(),
  ]);
  await store.put('meta', { key: 'lastExportAt', value: Date.now() });
  emit();
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    baskets,
    items,
    plan,
    settings,
  };
}

export async function getLastExportAt() {
  return (await store.get('meta', 'lastExportAt'))?.value ?? null;
}

// Pomocniki do bezpiecznego wczytania pliku (plik może być uszkodzony albo obcy).
const str = (v, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 80;
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isColor = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

/**
 * Sprawdza i porządkuje dane z pliku kopii. Zwraca { baskets, items, plan, settings, exportedAt }
 * albo rzuca błąd z prostym komunikatem.
 */
export function parseBackup(json) {
  let raw;
  try {
    raw = typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    throw new Error('To nie jest poprawny plik JSON.');
  }
  if (!raw || raw.app !== BACKUP_APP || !Array.isArray(raw.baskets) || !Array.isArray(raw.items) || !Array.isArray(raw.plan)) {
    throw new Error('Ten plik nie wygląda na kopię z Planera z koszykami.');
  }

  const baskets = raw.baskets.filter((b) => b && isId(b.id)).map((b, i) => ({
    id: b.id,
    name: str(b.name, 60) || 'Koszyk',
    emoji: str(b.emoji, 16) || '🧺',
    color: isColor(b.color) ? b.color : '#607D8B',
    description: str(b.description, 200),
    defaultRepeatable: !!b.defaultRepeatable,
    order: num(b.order) ?? i,
    deletedAt: num(b.deletedAt),
  }));
  const basketIds = new Set(baskets.map((b) => b.id));

  const items = raw.items.filter((it) => it && isId(it.id) && basketIds.has(it.basketId)).map((it) => ({
    id: it.id,
    basketId: it.basketId,
    title: str(it.title, 120) || 'Bez nazwy',
    note: str(it.note, 300),
    repeatable: !!it.repeatable,
    createdAt: num(it.createdAt) ?? Date.now(),
    completedAt: num(it.completedAt),
    example: !!it.example,
    deletedAt: num(it.deletedAt),
  }));
  const itemIds = new Set(items.map((it) => it.id));

  const plan = raw.plan.filter((e) => e && isId(e.id) && itemIds.has(e.itemId) && isDate(e.date)).map((e, i) => ({
    id: e.id,
    itemId: e.itemId,
    date: e.date,
    section: SECTION_IDS.includes(e.section) ? e.section : 'activity',
    done: !!e.done,
    doneAt: num(e.doneAt),
    order: num(e.order) ?? i,
  }));

  const s = raw.settings || {};
  const settings = {
    hintEnabled: s.hintEnabled !== false,
    hintLimit: Math.min(30, Math.max(1, Math.round(num(s.hintLimit) ?? DEFAULT_SETTINGS.hintLimit))),
    theme: ['light', 'dark', 'system'].includes(s.theme) ? s.theme : 'system',
    backupReminderDays: BACKUP_REMINDER_OPTIONS.includes(s.backupReminderDays) ? s.backupReminderDays : DEFAULT_SETTINGS.backupReminderDays,
  };

  return { baskets, items, plan, settings, exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null };
}

/** Zastępuje wszystkie dane danymi z kopii (po parseBackup). */
export async function importAll(backup) {
  const keep = (await Promise.all(['lastExportAt', 'firstUseAt'].map((k) => store.get('meta', k)))).filter(Boolean);
  await store.clearAll();
  await store.batch([
    ...keep.map((rec) => ({ store: 'meta', put: rec })),
    ...backup.baskets.map((b) => ({ store: 'baskets', put: b })),
    ...backup.items.map((it) => ({ store: 'items', put: it })),
    ...backup.plan.map((e) => ({ store: 'plan', put: e })),
    { store: 'meta', put: { key: 'seeded', value: true } },
    { store: 'meta', put: { key: 'settings', value: backup.settings } },
  ]);
  emit();
}

// ---------- przypominajka o kopii zapasowej ----------

const DAY_MS = 24 * 60 * 60 * 1000;

/** Czy w aplikacji jest coś Twojego (własne pozycje albo plan) — przy samych przykładach nie przypominamy. */
async function hasOwnData() {
  const [items, plan] = await Promise.all([store.getAll('items'), store.getAll('plan')]);
  return plan.length > 0 || items.some((it) => !it.example && !it.deletedAt);
}

/**
 * Zwraca { daysSince } gdy warto delikatnie przypomnieć o kopii, albo null.
 * daysSince = null, gdy kopii nie było nigdy.
 */
export async function backupReminderState() {
  const settings = await getSettings();
  if (!settings.backupReminderDays) return null;
  const [last, first, snooze] = await Promise.all(
    ['lastExportAt', 'firstUseAt', 'backupSnoozeUntil'].map(async (k) => (await store.get('meta', k))?.value ?? null),
  );
  const now = Date.now();
  if (snooze && now < snooze) return null;
  const since = last ?? first ?? now;
  if (now - since < settings.backupReminderDays * DAY_MS) return null;
  if (!(await hasOwnData())) return null;
  return { daysSince: last ? Math.floor((now - last) / DAY_MS) : null };
}

/** „Później” — chowa przypominajkę na kilka dni. */
export async function snoozeBackupReminder(days = 3) {
  await store.put('meta', { key: 'backupSnoozeUntil', value: Date.now() + days * DAY_MS });
  emit();
}
