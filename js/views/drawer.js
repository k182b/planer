// Szuflada koszyków na dole ekranu (widok dnia i tygodnia).
// Zakładki z emoji koszyków, pod nimi pozycje wybranego koszyka.

import * as data from '../data.js';
import { h, icon } from '../ui.js';
import { ui, saveUi } from '../state.js';
import { openAddToPlan } from './item-sheets.js';
import * as dnd from '../dnd.js';

let resizeObserver = null;

/** Buduje szufladę. Wywołaj po wstawieniu do DOM: activate(el). */
export async function buildDrawer() {
  const baskets = await data.getBaskets();
  if (!baskets.some((b) => b.id === ui.activeBasketId)) ui.activeBasketId = baskets[0]?.id ?? null;
  const active = baskets.find((b) => b.id === ui.activeBasketId);
  const items = active ? await data.getVisibleItems(active.id) : [];

  const tabs = h('div', { class: 'drawer-tabs', role: 'tablist', 'aria-label': 'Koszyki' },
    baskets.map((b) => h('button', {
      type: 'button',
      role: 'tab',
      class: 'drawer-tab',
      style: { '--b': b.color },
      'aria-selected': String(b.id === ui.activeBasketId),
      'aria-label': b.name,
      title: b.name,
      onclick: () => {
        if (b.id === ui.activeBasketId && ui.drawerOpen) ui.drawerOpen = false;
        else {
          ui.activeBasketId = b.id;
          ui.drawerOpen = true;
        }
        saveUi();
        data.notify();
      },
    }, b.emoji)),
  );

  // Uchwyt na górze szuflady (jak w okienkach iPhone'a): stuknięcie zwija / rozwija.
  const grip = h('button', {
    type: 'button',
    class: 'drawer-grip',
    'aria-expanded': String(ui.drawerOpen),
    'aria-label': ui.drawerOpen ? 'Zwiń koszyki' : 'Rozwiń koszyki',
    title: ui.drawerOpen ? 'Zwiń' : 'Rozwiń',
    onclick: () => {
      ui.drawerOpen = !ui.drawerOpen;
      saveUi();
      data.notify();
    },
  });

  let body = null;
  if (active) {
    const addInput = h('input', {
      type: 'text',
      class: 'quick-add-input',
      placeholder: `+ Dodaj do „${active.name}”`,
      'aria-label': `Dodaj pozycję do koszyka ${active.name}`,
      enterkeyhint: 'done',
      autocomplete: 'off',
      maxlength: '120',
      dataset: { focusKey: `drawer-add-${active.id}` },
    });
    const list = h('ul', {
      class: 'item-list drawer-list',
      dataset: { drop: 'basket', empty: 'Pusto. Dopisz coś powyżej.' },
    }, items.map((it) => h('li', { class: 'item-card drawer-item', dataset: { itemId: it.id } },
      h('button', {
        type: 'button',
        class: 'item-main',
        'aria-label': `${it.title}${it.repeatable ? ', powtarzalne' : ''}. Dodaj do planu`,
        onclick: () => openAddToPlan(it, active),
      },
      h('span', { class: 'item-stripe', 'aria-hidden': 'true' }),
      h('span', { class: 'item-text' }, h('span', { class: 'item-title' }, it.title)),
      it.repeatable ? h('span', { class: 'repeat-mark', title: 'Powtarzalne' }, icon('repeat')) : null,
      ),
    )));

    body = h('div', { class: 'drawer-body', style: { '--b': active.color } },
      h('p', { class: 'drawer-hint' },
        h('strong', {}, active.name),
        ' · przeciągnij lub stuknij',
      ),
      h('form', {
        class: 'quick-add',
        onsubmit: async (e) => {
          e.preventDefault();
          const title = addInput.value.trim();
          if (!title) return;
          addInput.value = '';
          await data.addItem(active.id, title);
        },
      }, addInput),
      list,
      h('p', { class: 'drawer-drop-hint', 'aria-hidden': 'true' }, 'Upuść tutaj, żeby zdjąć z planu'),
    );
  }

  return h('aside', {
    class: 'drawer',
    'data-open': String(ui.drawerOpen),
    'data-drop-zone': '',
    'aria-label': 'Koszyki',
  },
  grip,
  h('div', { class: 'drawer-bar' }, tabs),
  body,
  );
}

/** Podłącza przeciąganie i śledzenie wysokości szuflady (żeby treść nie chowała się pod nią). */
export function activate(drawerEl) {
  const list = drawerEl.querySelector('.drawer-list');
  if (list) dnd.basketList(list);
  resizeObserver?.disconnect();
  resizeObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--drawer-h', `${drawerEl.offsetHeight}px`);
  });
  resizeObserver.observe(drawerEl);
}

export function deactivate() {
  resizeObserver?.disconnect();
  resizeObserver = null;
  document.documentElement.style.removeProperty('--drawer-h');
}
