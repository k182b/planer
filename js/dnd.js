// Przeciąganie i upuszczanie (SortableJS z folderu vendor/, dostępny jako window.Sortable).
//
// Pojemniki rozpoznajemy po atrybucie data-drop:
//   "basket"  — lista pozycji w szufladzie koszyków (upuszczenie tu = zdjęcie z planu)
//   "section" — sekcja dnia (data-date, data-section)
//   "day"     — dzień na pasku tygodnia (data-date) — przeniesienie wpisu na ten dzień
// Karty: pozycja z koszyka ma data-item-id, wpis z planu ma data-entry-id.

import * as data from './data.js';
import { toast } from './ui.js';

let instances = [];

const BASE = {
  animation: 150,
  delay: 200, // krótkie przytrzymanie palcem, żeby nie kolidowało z przewijaniem
  delayOnTouchOnly: true,
  touchStartThreshold: 6,
  forceFallback: true, // własna obsługa przeciągania — działa dobrze na iPhonie
  fallbackOnBody: true,
  fallbackTolerance: 4,
  scroll: true,
  bubbleScroll: true,
  scrollSensitivity: 80,
  emptyInsertThreshold: 30,
  filter: '.no-drag',
  preventOnFilter: false,
  ghostClass: 'is-ghost',
  chosenClass: 'is-chosen',
  dragClass: 'is-lifted',
  fallbackClass: 'is-lifted',
};

const fromSection = (_to, from) => from.el.dataset.drop === 'section';

export function destroyAll() {
  for (const s of instances) s.destroy();
  instances = [];
}

function create(el, options) {
  if (!window.Sortable) return;
  instances.push(window.Sortable.create(el, { ...BASE, ...options, onStart, onMove, onEnd }));
}

export function basketList(el) {
  create(el, { group: { name: 'plan', pull: 'clone', put: fromSection }, sort: false });
}

export function sectionList(el) {
  create(el, { group: { name: 'plan', pull: true, put: true } });
}

export function dayTarget(el) {
  create(el, { group: { name: 'plan', pull: false, put: fromSection }, sort: false });
}

// ---------- obsługa zdarzeń ----------

function onStart(evt) {
  document.body.classList.add('is-dragging');
  if (evt.from.dataset.drop === 'section') document.body.classList.add('is-dragging-entry');
  navigator.vibrate?.(8);
}

function highlight(target) {
  document.querySelectorAll('.is-drop-target').forEach((el) => el.classList.remove('is-drop-target'));
  target?.closest('[data-drop-zone]')?.classList.add('is-drop-target');
}

function onMove(evt) {
  highlight(evt.to);
  return true;
}

async function onEnd(evt) {
  document.body.classList.remove('is-dragging', 'is-dragging-entry');
  highlight(null);

  const from = evt.from.dataset.drop;
  const to = evt.to.dataset.drop;
  const card = evt.item;

  if (from === 'basket' && to === 'section') {
    card.remove(); // widok i tak zaraz się przerysuje
    await data.addEntry(card.dataset.itemId, evt.to.dataset.date, evt.to.dataset.section, evt.newIndex);
    return;
  }

  if (from === 'section') {
    const entryId = card.dataset.entryId;
    if (to === 'section') {
      if (evt.from === evt.to && evt.oldIndex === evt.newIndex) return;
      await data.moveEntry(entryId, evt.to.dataset.date, evt.to.dataset.section, evt.newIndex);
    } else if (to === 'day') {
      card.remove();
      await data.moveEntry(entryId, evt.to.dataset.date, evt.from.dataset.section);
      toast('Przeniesiono na inny dzień');
    } else if (to === 'basket') {
      card.remove();
      const undo = await data.removeEntry(entryId);
      if (!undo) return;
      const msg = undo.item?.repeatable ? 'Zdjęto z planu' : `„${undo.item?.title}” wróciło do koszyka`;
      toast(msg, { actionLabel: 'Cofnij', onAction: () => data.restoreEntry(undo) });
    }
  }
}
