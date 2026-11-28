// Wspólne arkusze dla pozycji: edycja, usuwanie, „Dodaj do planu”, opcje wpisu w planie.

import * as data from '../data.js';
import { h, toggle, openSheet, confirmSheet, toast, field, plural } from '../ui.js';
import { ui } from '../state.js';
import { weekDays, addDays, todayKey, formatLong, formatRange, fromKey, DAY_SHORT } from '../dates.js';

// ---------- edycja pozycji ----------

export async function editItem(item) {
  const baskets = await data.getBaskets();

  openSheet({
    title: 'Edytuj pozycję',
    content: (close) => {
      const titleInput = h('input', { type: 'text', name: 'title', required: true, maxlength: '120', value: item.title, autocomplete: 'off' });
      const noteInput = h('textarea', { name: 'note', rows: '2', maxlength: '300', placeholder: 'np. rano, przed pracą' });
      noteInput.value = item.note || '';
      const basketSelect = h('select', { name: 'basketId' },
        baskets.map((b) => h('option', { value: b.id, selected: b.id === item.basketId }, `${b.emoji} ${b.name}`)),
      );
      const repeatRow = toggle({
        label: 'Powtarzalne ↻',
        name: 'repeatable',
        checked: item.repeatable,
        hint: 'Zostaje w koszyku po zaplanowaniu, możesz ją wrzucać do wielu dni.',
      });

      const form = h('form', {
        class: 'sheet-body form',
        onsubmit: async (e) => {
          e.preventDefault();
          const title = titleInput.value.trim();
          if (!title) {
            titleInput.focus();
            return;
          }
          await data.updateItem(item.id, {
            title,
            note: noteInput.value.trim(),
            basketId: basketSelect.value,
            repeatable: repeatRow.querySelector('input').checked,
          });
          close();
        },
      },
      field('Nazwa', titleInput),
      field('Notatka (opcjonalnie)', noteInput),
      field('Koszyk', basketSelect),
      repeatRow,
      h('div', { class: 'sheet-actions' },
        h('button', {
          type: 'button',
          class: 'btn btn-ghost btn-left',
          onclick: () => {
            close();
            removeItem(item);
          },
        }, 'Usuń'),
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => close() }, 'Anuluj'),
        h('button', { type: 'submit', class: 'btn btn-primary' }, 'Zapisz'),
      ),
      );
      return form;
    },
  });
}

export async function removeItem(item) {
  const future = await data.countFutureEntries(item.id);
  const extra = future > 0
    ? ` Zniknie też z planu (${future} ${plural(future, 'wpis', 'wpisy', 'wpisów')} od dziś).`
    : '';
  const ok = await confirmSheet({
    title: `Usunąć „${item.title}”?`,
    message: `Pozycja zniknie z koszyka.${extra}`,
    confirmLabel: 'Usuń',
    danger: true,
  });
  if (!ok) return;
  const undo = await data.deleteItem(item.id);
  toast(`Usunięto „${item.title}”`, { actionLabel: 'Cofnij', onAction: () => data.restoreItem(undo) });
}

// ---------- wybór dnia i sekcji (bez przeciągania) ----------

/** Pasek wyboru dnia z przewijaniem tygodni. Zwraca { el, get() }. */
function dayPicker(initialDate) {
  let selected = initialDate;
  let anchor = initialDate;
  const el = h('div', { class: 'day-picker' });
  const today = todayKey();

  const draw = () => {
    const days = weekDays(anchor);
    el.replaceChildren(
      h('div', { class: 'day-picker-nav' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Poprzedni tydzień', onclick: () => { anchor = addDays(anchor, -7); draw(); } }, '‹'),
        h('span', { class: 'day-picker-range' }, formatRange(days[0], days[6])),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Następny tydzień', onclick: () => { anchor = addDays(anchor, 7); draw(); } }, '›'),
      ),
      h('div', { class: 'day-picker-days', role: 'radiogroup', 'aria-label': 'Dzień' },
        days.map((d) => h('button', {
          type: 'button',
          role: 'radio',
          class: `day-chip${d === today ? ' is-today' : ''}`,
          'aria-checked': String(d === selected),
          'aria-label': formatLong(d),
          onclick: () => { selected = d; draw(); },
        },
        h('span', { class: 'day-chip-name' }, DAY_SHORT[fromKey(d).getDay()]),
        h('span', { class: 'day-chip-num' }, fromKey(d).getDate()),
        )),
      ),
    );
  };
  draw();
  return { el, get: () => selected };
}

function sectionButtons({ current, onPick }) {
  return h('div', { class: 'section-picks' },
    data.SECTIONS.map((s) => h('button', {
      type: 'button',
      class: `section-pick sec-${s.id}`,
      'aria-current': s.id === current ? 'true' : null,
      onclick: () => onPick(s),
    }, s.name)),
  );
}

function sectionName(id) {
  return data.SECTIONS.find((s) => s.id === id)?.name || '';
}

/** Arkusz „Dodaj do planu” — otwierany stuknięciem pozycji w szufladzie koszyków. */
export function openAddToPlan(item, basket) {
  openSheet({
    title: 'Dodaj do planu',
    content: (close) => {
      const picker = dayPicker(ui.selectedDate);
      return h('div', { class: 'sheet-body' },
        h('p', { class: 'sheet-item' },
          h('span', { class: 'sheet-item-emoji', 'aria-hidden': 'true' }, basket?.emoji || ''),
          h('span', {}, item.title),
          item.repeatable ? h('small', { class: 'muted' }, ' ↻ zostanie w koszyku') : null,
        ),
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Dzień'), picker.el),
        h('div', { class: 'field' },
          h('span', { class: 'field-label' }, 'Sekcja (stuknij, żeby dodać)'),
          sectionButtons({
            onPick: async (s) => {
              const date = picker.get();
              const entry = await data.addEntry(item.id, date, s.id);
              close();
              toast(`Dodano: ${formatLong(date)} · ${s.name}`, {
                actionLabel: 'Cofnij',
                onAction: () => data.removeEntry(entry.id),
              });
            },
          }),
        ),
        h('div', { class: 'sheet-actions' },
          h('button', { type: 'button', class: 'btn btn-ghost btn-left', onclick: () => { close(); editItem(item); } }, 'Edytuj pozycję'),
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => close() }, 'Anuluj'),
        ),
      );
    },
  });
}

/** Zdejmuje wpis z planu i pokazuje „Cofnij”. */
export async function unplanEntry(entry) {
  const undo = await data.removeEntry(entry.id);
  const msg = entry.item.repeatable ? 'Zdjęto z planu' : `„${entry.item.title}” wróciło do koszyka`;
  toast(msg, { actionLabel: 'Cofnij', onAction: () => data.restoreEntry(undo) });
}

/** Opcje wpisu w planie: przeniesienie na inny dzień/sekcję, zdjęcie z planu, edycja. */
export function openEntrySheet(entry) {
  openSheet({
    title: entry.item.title,
    content: (close) => {
      const picker = dayPicker(entry.date);
      return h('div', { class: 'sheet-body' },
        h('p', { class: 'sheet-item muted' },
          h('span', { class: 'sheet-item-emoji', 'aria-hidden': 'true' }, entry.basket?.emoji || ''),
          h('span', {}, `${entry.basket?.name || ''} · teraz: ${sectionName(entry.section)}`),
        ),
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Przenieś na dzień'), picker.el),
        h('div', { class: 'field' },
          h('span', { class: 'field-label' }, 'Sekcja (stuknij, żeby przenieść)'),
          sectionButtons({
            current: entry.section,
            onPick: async (s) => {
              const date = picker.get();
              close();
              if (date === entry.date && s.id === entry.section) return;
              await data.moveEntry(entry.id, date, s.id);
              toast(`Przeniesiono: ${formatLong(date)} · ${s.name}`);
            },
          }),
        ),
        h('div', { class: 'sheet-actions' },
          h('button', { type: 'button', class: 'btn btn-ghost btn-left', onclick: () => { close(); unplanEntry(entry); } }, 'Zdejmij z planu'),
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { close(); editItem(entry.item); } }, 'Edytuj'),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: () => close() }, 'Zamknij'),
        ),
      );
    },
  });
}
