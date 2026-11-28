// Ustawienia: motyw, podpowiedź o minimalizmie, kopia zapasowa (eksport/import), przykłady.

import * as data from '../data.js';
import { h, toggle, confirmSheet, toast, plural } from '../ui.js';
import { applyTheme } from '../theme.js';
import { todayKey, toKey, formatDate } from '../dates.js';

const THEMES = [
  { id: 'light', label: 'Jasny' },
  { id: 'dark', label: 'Ciemny' },
  { id: 'system', label: 'Systemowy' },
];

export async function render(root) {
  const [settings, lastExportAt, exampleCount] = await Promise.all([
    data.getSettings(),
    data.getLastExportAt(),
    data.countExamples(),
  ]);

  root.replaceChildren(
    h('div', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Ustawienia')),
    h('div', { class: 'settings-list' },
      themeCard(settings),
      paceCard(settings),
      backupCard(lastExportAt),
      examplesCard(exampleCount),
      h('p', { class: 'settings-footnote' },
        'Wszystko zostaje na tym urządzeniu. Bez kont, bez internetu, bez śledzenia.'),
    ),
  );
}

// ---------- motyw ----------

function themeCard(settings) {
  return card('Wygląd', 'Systemowy dopasowuje się do trybu jasnego lub ciemnego w telefonie.',
    h('div', { class: 'choice-group', role: 'radiogroup', 'aria-label': 'Motyw' },
      THEMES.map((t) => h('button', {
        type: 'button',
        role: 'radio',
        class: 'choice',
        'aria-checked': String(settings.theme === t.id),
        onclick: () => {
          applyTheme(t.id);
          data.updateSettings({ theme: t.id });
        },
      }, t.label)),
    ),
  );
}

// ---------- spokojne tempo ----------

function paceCard(settings) {
  const row = toggle({
    label: 'Podpowiedź o spokojnym tempie',
    name: 'hintEnabled',
    checked: settings.hintEnabled,
    hint: 'Delikatna informacja, gdy w jednym dniu jest sporo rzeczy. Niczego nie blokuje.',
  });
  row.querySelector('input').addEventListener('change', (e) => data.updateSettings({ hintEnabled: e.target.checked }));

  const setLimit = (n) => data.updateSettings({ hintLimit: Math.min(30, Math.max(1, n)) });
  const n = settings.hintLimit;

  return card('Spokojne tempo', null,
    row,
    h('div', { class: `stepper-row${settings.hintEnabled ? '' : ' is-disabled'}` },
      h('span', { class: 'stepper-text' }, 'Pokaż ją, gdy w dniu jest więcej niż'),
      h('div', { class: 'stepper', role: 'group', 'aria-label': 'Limit pozycji w dniu' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Mniej', disabled: !settings.hintEnabled || n <= 1, onclick: () => setLimit(n - 1) }, '−'),
        h('output', { class: 'stepper-value', 'aria-live': 'polite' }, String(n)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Więcej', disabled: !settings.hintEnabled || n >= 30, onclick: () => setLimit(n + 1) }, '+'),
      ),
      h('span', { class: 'stepper-text' }, plural(n, 'pozycja', 'pozycje', 'pozycji')),
    ),
  );
}

// ---------- kopia zapasowa ----------

function backupCard(lastExportAt) {
  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'visually-hidden',
    tabindex: '-1',
    'aria-hidden': 'true',
    onchange: async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) await importFromFile(file);
    },
  });

  return card('Kopia zapasowa',
    'Dane są zapisane tylko na tym urządzeniu. Plik z kopią przyda się przy zmianie telefonu albo przeglądarki.',
    h('div', { class: 'settings-actions' },
      h('button', { type: 'button', class: 'btn btn-primary', onclick: exportToFile }, 'Eksportuj do pliku'),
      h('button', { type: 'button', class: 'btn btn-glass', onclick: () => fileInput.click() }, 'Wczytaj z pliku'),
      fileInput,
    ),
    h('p', { class: 'settings-meta' },
      lastExportAt ? `Ostatnia kopia: ${formatDate(toKey(new Date(lastExportAt)))}` : 'Nie było jeszcze kopii.'),
  );
}

async function exportToFile() {
  const backup = await data.exportAll();
  const name = `planer-koszyki-${todayKey()}.json`;
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });

  // Na telefonie: arkusz „Udostępnij” (np. „Zachowaj w Plikach”). Na komputerze: zwykłe pobranie.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Kopia Planera z koszykami' });
      toast('Kopia gotowa');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return; // użytkownik zamknął arkusz
    }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`Zapisano plik ${name}`);
}

async function importFromFile(file) {
  let backup;
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error('Ten plik jest za duży jak na kopię planera.');
    backup = data.parseBackup(await file.text());
  } catch (err) {
    toast(err.message || 'Nie udało się odczytać pliku.');
    return;
  }

  const alive = (list) => list.filter((r) => !r.deletedAt).length;
  const nb = alive(backup.baskets);
  const ni = alive(backup.items);
  const np = backup.plan.length;
  const when = backup.exportedAt ? ` z ${formatDate(toKey(new Date(backup.exportedAt)))}` : '';

  const ok = await confirmSheet({
    title: 'Zastąpić dane kopią?',
    message: `W pliku${when}: ${nb} ${plural(nb, 'koszyk', 'koszyki', 'koszyków')}, ${ni} ${plural(ni, 'pozycja', 'pozycje', 'pozycji')}, `
      + `${np} ${plural(np, 'wpis', 'wpisy', 'wpisów')} w planie. Obecne dane na tym urządzeniu zostaną zastąpione. `
      + 'Jeśli chcesz je zachować, najpierw zrób eksport.',
    confirmLabel: 'Zastąp dane',
    danger: true,
  });
  if (!ok) return;

  await data.importAll(backup);
  applyTheme(backup.settings.theme);
  toast('Wczytano kopię');
}

// ---------- przykłady ----------

function examplesCard(count) {
  return card('Przykładowe pozycje',
    'Pozycje dodane na start, których jeszcze nie użyłeś w planie.',
    h('div', { class: 'settings-actions' },
      h('button', {
        type: 'button',
        class: 'btn btn-glass',
        disabled: count === 0,
        onclick: () => clearExamples(count),
      }, count ? `Wyczyść przykłady (${count})` : 'Brak przykładów do usunięcia'),
    ),
  );
}

async function clearExamples(count) {
  const ok = await confirmSheet({
    title: 'Wyczyścić przykłady?',
    message: `Z koszyków zniknie ${count} ${plural(count, 'przykładowa pozycja', 'przykładowe pozycje', 'przykładowych pozycji')}. Twoje własne pozycje zostaną.`,
    confirmLabel: 'Wyczyść',
  });
  if (!ok) return;
  const removed = await data.clearExamples();
  toast(`Usunięto ${removed.length} ${plural(removed.length, 'przykład', 'przykłady', 'przykładów')}`, {
    actionLabel: 'Cofnij',
    onAction: () => data.restoreItems(removed),
  });
}

// ---------- pomocniki ----------

function card(title, description, ...children) {
  return h('section', { class: 'settings-card glass' },
    h('h2', { class: 'settings-title' }, title),
    description ? h('p', { class: 'settings-desc' }, description) : null,
    ...children,
  );
}
