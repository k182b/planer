// Elementy wspólne dla widoku dnia i tygodnia: nawigacja tygodnia, karta wpisu,
// układ strony z szufladą koszyków (na dole na telefonie, z boku na szerokim ekranie).

import * as data from '../data.js';
import { h, icon, plural } from '../ui.js';
import { exportToFile } from '../backup.js';
import { ui } from '../state.js';
import { weekDays, addDays, todayKey, formatRange } from '../dates.js';
import * as dnd from '../dnd.js';
import { activate, deactivate } from './drawer.js';
import { openEntrySheet } from './item-sheets.js';

export function goToDate(d) {
  ui.selectedDate = d;
  data.notify();
}

/** ‹ 23–29 listopada › [Dziś] */
export function weekNav(date, { todayActive }) {
  const days = weekDays(date);
  return h('div', { class: 'week-nav' },
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Poprzedni tydzień', onclick: () => goToDate(addDays(date, -7)) }, '‹'),
    h('span', { class: 'week-range' }, formatRange(days[0], days[6])),
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Następny tydzień', onclick: () => goToDate(addDays(date, 7)) }, '›'),
    h('button', {
      type: 'button',
      class: 'btn btn-glass btn-small',
      disabled: todayActive,
      onclick: () => goToDate(todayKey()),
    }, 'Dziś'),
  );
}

/** Liczba wpisów w dniu i czy przekracza limit z ustawień (podpowiedź o minimalizmie). */
export function isBusyDay(dayPlan, settings) {
  if (!settings.hintEnabled) return false;
  const count = Object.values(dayPlan).reduce((n, list) => n + list.length, 0);
  return count > settings.hintLimit;
}

/** Delikatna, życzliwa podpowiedź — nic nie blokuje. */
export function paceHint({ compact = false } = {}) {
  return compact
    ? h('p', { class: 'pace-hint pace-hint-compact', role: 'note' },
      h('span', { 'aria-hidden': 'true' }, '🌱 '), 'Sporo tego. Pamiętaj o swoim tempie.')
    : h('p', { class: 'pace-hint', role: 'note' },
      h('span', { class: 'pace-icon', 'aria-hidden': 'true' }, '🌱'),
      h('span', {}, 'Sporo tego na jeden dzień. Pamiętaj o swoim tempie 🙂'));
}

/** Łagodna przypominajka o kopii zapasowej (state z data.backupReminderState()). */
export function backupReminder(state) {
  const text = state.daysSince === null
    ? 'Warto zrobić pierwszą kopię zapasową planera.'
    : `Ostatnia kopia: ${state.daysSince} ${plural(state.daysSince, 'dzień', 'dni', 'dni')} temu. Zrobić teraz?`;
  return h('div', { class: 'backup-reminder', role: 'note' },
    h('span', { class: 'pace-icon', 'aria-hidden': 'true' }, '💾'),
    h('span', { class: 'backup-reminder-text' }, text),
    h('span', { class: 'backup-reminder-actions' },
      h('button', { type: 'button', class: 'btn btn-primary btn-small', onclick: exportToFile }, 'Zrób kopię'),
      h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => data.snoozeBackupReminder(3) }, 'Później'),
    ),
  );
}

/** Lista wpisów jednej sekcji jednego dnia (pojemnik do przeciągania). */
export function sectionList(date, sectionId, entries, { isPast, empty }) {
  return h('ul', {
    class: 'plan-list',
    dataset: { drop: 'section', date, section: sectionId, empty },
  }, entries.map((e) => entryCard(e, isPast)));
}

/** Karta wpisu w planie. */
export function entryCard(entry, isPast = false) {
  const { item, basket } = entry;
  const classes = ['plan-card'];
  if (entry.done) classes.push('is-done');
  if (isPast && !entry.done) classes.push('is-faded');
  if (ui.justToggledEntry === entry.id && entry.done) classes.push('just-done');

  return h('li', {
    class: classes.join(' '),
    style: { '--b': basket?.color || '#607D8B' },
    dataset: { entryId: entry.id },
  },
  h('button', {
    type: 'button',
    class: 'check no-drag',
    role: 'checkbox',
    'aria-checked': String(!!entry.done),
    'aria-label': `Zrobione: ${item.title}`,
    onclick: () => {
      ui.justToggledEntry = entry.id;
      data.setEntryDone(entry.id, !entry.done);
    },
  }, h('span', { class: 'check-box', 'aria-hidden': 'true' })),
  h('button', {
    type: 'button',
    class: 'plan-main',
    'aria-label': `${item.title}. Opcje`,
    onclick: () => openEntrySheet(entry),
  },
  h('span', { class: 'item-stripe', 'aria-hidden': 'true' }),
  h('span', { class: 'plan-emoji', 'aria-hidden': 'true' }, basket?.emoji || ''),
  h('span', { class: 'plan-title' }, item.title),
  item.repeatable ? h('span', { class: 'repeat-mark', title: 'Powtarzalne' }, icon('repeat')) : null,
  ),
  );
}

/**
 * Wstawia stronę planu: nagłówek + treść + szuflada, podłącza przeciąganie
 * i zachowuje przewinięcie szuflady między przerysowaniami.
 */
export function mountPlanPage(root, { head, main, drawer }) {
  const oldBody = root.querySelector('.drawer-body');
  const oldTabs = root.querySelector('.drawer-tabs');
  const bodyScroll = oldBody?.scrollTop ?? 0;
  const tabsScroll = oldTabs?.scrollLeft ?? 0;

  dnd.destroyAll();
  root.replaceChildren(
    ...head,
    h('div', { class: 'plan-layout' },
      h('div', { class: 'plan-main-col' }, main),
      drawer,
    ),
  );

  root.querySelectorAll('.plan-list').forEach((el) => dnd.sectionList(el));
  root.querySelectorAll('.pill-drop').forEach((el) => dnd.dayTarget(el));
  activate(drawer);

  const newBody = root.querySelector('.drawer-body');
  if (newBody) newBody.scrollTop = bodyScroll;
  const newTabs = root.querySelector('.drawer-tabs');
  if (newTabs) newTabs.scrollLeft = tabsScroll;
  ui.justToggledEntry = null;
}

export function unmountPlanPage() {
  dnd.destroyAll();
  deactivate();
}
