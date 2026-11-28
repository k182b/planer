// Ekran zarządzania koszykami: pozycje, szybkie dodawanie, edycja, „Zrobione”.

import * as data from '../data.js';
import { BASKET_PALETTE } from '../seed.js';
import { h, icon, toggle, openSheet, confirmSheet, toast, field, plural } from '../ui.js';
import { editItem } from './item-sheets.js';
import { toKey, formatDate } from '../dates.js';

// Które sekcje „Zrobione” są rozwinięte (pamiętane do zamknięcia aplikacji).
const openDone = new Set();

export async function render(root) {
  const baskets = await data.getBaskets();
  const contents = await Promise.all(
    baskets.map(async (b) => ({
      basket: b,
      items: await data.getVisibleItems(b.id),
      done: await data.getDoneItems(b.id),
    })),
  );

  root.replaceChildren(
    h('div', { class: 'page-head' },
      h('h1', { class: 'page-title' }, 'Koszyki'),
      h('p', { class: 'page-sub' }, 'Mniej znaczy więcej. Wybieraj to, co Ci służy.'),
    ),
    h('div', { class: 'basket-grid' }, contents.map(basketCard)),
    h('div', { class: 'page-foot' },
      h('button', { type: 'button', class: 'btn btn-glass', onclick: () => editBasket(null) },
        icon('plus'), 'Nowy koszyk'),
    ),
  );
}

function basketCard({ basket, items, done }) {
  const addInput = h('input', {
    type: 'text',
    class: 'quick-add-input',
    placeholder: '+ Dodaj',
    'aria-label': `Dodaj pozycję do koszyka ${basket.name}`,
    enterkeyhint: 'done',
    autocomplete: 'off',
    maxlength: '120',
    dataset: { focusKey: `add-${basket.id}` },
  });

  const addForm = h('form', {
    class: 'quick-add',
    onsubmit: async (e) => {
      e.preventDefault();
      const title = addInput.value.trim();
      if (!title) return;
      addInput.value = '';
      await data.addItem(basket.id, title);
    },
  }, addInput);

  const doneDetails = h('details', {
    class: 'done-list',
    open: openDone.has(basket.id),
    ontoggle: (e) => {
      if (e.target.open) openDone.add(basket.id);
      else openDone.delete(basket.id);
    },
  },
  h('summary', {}, icon('chevron'), `Zrobione (${done.length})`),
  done.length
    ? h('ul', {}, done.map((it) => h('li', {},
      h('span', { class: 'done-check', 'aria-hidden': 'true' }, '✓'),
      h('span', { class: 'done-title' }, it.title),
      h('span', { class: 'done-date' }, formatDate(toKey(new Date(it.completedAt)))),
    )))
    : h('p', { class: 'muted small' }, 'Tu zbiorą się rzeczy, które już zrobisz.'),
  );

  return h('section', {
    class: 'basket-card glass',
    style: { '--b': basket.color },
    'aria-label': basket.name,
  },
  h('header', { class: 'basket-head' },
    h('span', { class: 'basket-emoji', 'aria-hidden': 'true' }, basket.emoji),
    h('div', { class: 'basket-titles' },
      h('h2', { class: 'basket-name' }, basket.name),
      basket.description ? h('p', { class: 'basket-desc' }, basket.description) : null,
    ),
    h('button', {
      type: 'button',
      class: 'icon-btn',
      'aria-label': `Edytuj koszyk ${basket.name}`,
      onclick: () => editBasket(basket),
    }, icon('more')),
  ),
  addForm,
  items.length
    ? h('ul', { class: 'item-list' }, items.map((it) => itemCard(it)))
    : h('p', { class: 'empty-text' }, 'Pusto. Dopisz coś, co Ci służy.'),
  doneDetails,
  );
}

function itemCard(item) {
  return h('li', { class: 'item-card' },
    h('button', {
      type: 'button',
      class: 'item-main',
      onclick: () => editItem(item),
      'aria-label': `${item.title}${item.repeatable ? ', powtarzalne' : ''}. Edytuj`,
    },
    h('span', { class: 'item-stripe', 'aria-hidden': 'true' }),
    h('span', { class: 'item-text' },
      h('span', { class: 'item-title' }, item.title),
      item.note ? h('span', { class: 'item-note' }, item.note) : null,
    ),
    ),
    h('button', {
      type: 'button',
      class: 'repeat-btn',
      'aria-pressed': String(!!item.repeatable),
      'aria-label': `Powtarzalne: ${item.title}`,
      title: item.repeatable ? 'Powtarzalne (zostaje w koszyku)' : 'Jednorazowe',
      onclick: () => data.updateItem(item.id, { repeatable: !item.repeatable }),
    }, icon('repeat')),
  );
}

// ---------- edycja / tworzenie koszyka ----------

function editBasket(basket) {
  const isNew = !basket;
  const b = basket || {
    name: '',
    emoji: '',
    color: BASKET_PALETTE[5],
    description: '',
    defaultRepeatable: false,
  };

  openSheet({
    title: isNew ? 'Nowy koszyk' : 'Edytuj koszyk',
    content: (close) => {
      const emojiInput = h('input', { type: 'text', name: 'emoji', class: 'emoji-input', maxlength: '16', value: b.emoji, placeholder: '🧺', 'aria-label': 'Emoji', autocomplete: 'off' });
      const nameInput = h('input', { type: 'text', name: 'name', required: true, maxlength: '60', value: b.name, autocomplete: 'off' });
      const descInput = h('textarea', { name: 'description', rows: '2', maxlength: '200', placeholder: 'Krótka podpowiedź, co tu wrzucać' });
      descInput.value = b.description || '';

      let color = b.color;
      const custom = h('input', { type: 'color', value: color, 'aria-label': 'Własny kolor' });
      const swatches = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Kolor koszyka' });
      const paintSwatches = () => {
        swatches.querySelectorAll('.swatch[data-color]').forEach((s) => {
          const on = s.dataset.color.toLowerCase() === color.toLowerCase();
          s.setAttribute('aria-checked', String(on));
        });
      };
      for (const c of BASKET_PALETTE) {
        swatches.append(h('button', {
          type: 'button',
          class: 'swatch',
          role: 'radio',
          style: { '--c': c },
          dataset: { color: c },
          'aria-label': `Kolor ${c}`,
          onclick: () => {
            color = c;
            custom.value = c;
            paintSwatches();
          },
        }));
      }
      custom.addEventListener('input', () => {
        color = custom.value;
        paintSwatches();
      });
      swatches.append(h('label', { class: 'swatch swatch-custom', title: 'Własny kolor' }, custom));
      paintSwatches();

      const repeatRow = toggle({
        label: 'Nowe pozycje powtarzalne',
        name: 'defaultRepeatable',
        checked: b.defaultRepeatable,
        hint: 'Domyślne ustawienie ↻ dla rzeczy dopisywanych do tego koszyka.',
      });

      const orderRow = isNew ? null : h('div', { class: 'field' },
        h('span', { class: 'field-label' }, 'Kolejność'),
        h('div', { class: 'order-buttons' },
          h('button', { type: 'button', class: 'btn btn-glass', onclick: () => data.moveBasket(b.id, -1) }, icon('up'), 'Wyżej'),
          h('button', { type: 'button', class: 'btn btn-glass', onclick: () => data.moveBasket(b.id, 1) }, icon('down'), 'Niżej'),
        ),
      );

      return h('form', {
        class: 'sheet-body form',
        onsubmit: async (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          if (!name) {
            nameInput.focus();
            return;
          }
          const values = {
            name,
            emoji: emojiInput.value.trim() || '🧺',
            color,
            description: descInput.value.trim(),
            defaultRepeatable: repeatRow.querySelector('input').checked,
          };
          if (isNew) await data.addBasket(values);
          else await data.updateBasket(b.id, values);
          close();
        },
      },
      h('div', { class: 'field-row' },
        field('Emoji', emojiInput, 'field-emoji'),
        field('Nazwa', nameInput, 'field-grow'),
      ),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Kolor'), swatches),
      field('Opis (opcjonalnie)', descInput),
      repeatRow,
      orderRow,
      h('div', { class: 'sheet-actions' },
        isNew ? null : h('button', {
          type: 'button',
          class: 'btn btn-ghost btn-left',
          onclick: () => {
            close();
            removeBasket(b);
          },
        }, 'Usuń koszyk'),
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => close() }, 'Anuluj'),
        h('button', { type: 'submit', class: 'btn btn-primary' }, isNew ? 'Dodaj' : 'Zapisz'),
      ),
      );
    },
  });
}

async function removeBasket(basket) {
  const items = await data.getVisibleItems(basket.id);
  const n = items.length;
  const ok = await confirmSheet({
    title: `Usunąć koszyk „${basket.name}”?`,
    message: n
      ? `Razem z nim znikną ${n} ${plural(n, 'pozycja', 'pozycje', 'pozycji')} i ich przyszłe wpisy w planie.`
      : 'Koszyk jest pusty.',
    confirmLabel: 'Usuń koszyk',
    danger: true,
  });
  if (!ok) return;
  const undo = await data.deleteBasket(basket.id);
  toast(`Usunięto koszyk „${basket.name}”`, { actionLabel: 'Cofnij', onAction: () => data.restoreBasket(undo) });
}
