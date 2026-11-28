// Pomocniki interfejsu: tworzenie elementów, arkusze (wysuwane okienka), potwierdzenia, toasty.

/**
 * Tworzy element DOM. Tekst użytkownika zawsze trafia jako textContent (bezpiecznie).
 * h('button', { class: 'btn', onclick: fn }, 'Zapisz')
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value);
    } else if (key === 'class') {
      el.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      for (const [prop, v] of Object.entries(value)) el.style.setProperty(prop, v);
    } else if (key === 'dataset') {
      Object.assign(el.dataset, value);
    } else if (key in el && typeof value !== 'string') {
      el[key] = value;
    } else {
      el.setAttribute(key, value === true ? '' : value);
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Ikony SVG używane w interfejsie (bez zewnętrznych plików). */
export function icon(name) {
  const paths = {
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    basket: '<path d="M5 10h14l-1.5 9a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7L5 10z"/><path d="M3 10h18"/><path d="M8 10l3-6"/><path d="M16 10l-3-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
  };
  const span = document.createElement('span');
  span.className = `icon icon-${name}`;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</svg>`;
  return span;
}

/** Przełącznik (wygląda jak w iOS), dostępny jako checkbox z rolą „switch”. */
export function toggle({ label, checked, name, hint }) {
  const input = h('input', { type: 'checkbox', role: 'switch', name, checked: !!checked });
  return h('label', { class: 'toggle-row' },
    h('span', { class: 'toggle-text' }, label, hint ? h('small', {}, hint) : null),
    input,
    h('span', { class: 'toggle', 'aria-hidden': 'true' }),
  );
}

// ---------- arkusz (bottom sheet) ----------

let openSheetEl = null;

// Śledzenie widocznej części ekranu (visualViewport): gdy na iPhonie wysuwa się klawiatura,
// okienko przesuwa się nad nią, a przyciski „Zapisz”/„Anuluj” zostają widoczne.
function syncViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  // Wysokość klawiatury = część ekranu zasłonięta od dołu.
  const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  root.style.setProperty('--vv-height', `${vv.height}px`);
  root.style.setProperty('--kb', `${Math.round(kb)}px`);
}

function watchViewport(on) {
  const vv = window.visualViewport;
  if (!vv) return;
  if (on) {
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
  } else {
    vv.removeEventListener('resize', syncViewport);
    vv.removeEventListener('scroll', syncViewport);
    document.documentElement.style.removeProperty('--kb');
    document.documentElement.style.removeProperty('--vv-height');
  }
}

/**
 * Otwiera arkusz wysuwany od dołu. content: element lub funkcja (close) => element.
 * Zwraca funkcję zamykającą.
 */
export function openSheet({ title, content, onClose, submitLabel, formId }) {
  closeSheet();
  const previousFocus = document.activeElement;
  const titleId = `sheet-title-${Date.now()}`;

  const close = () => {
    if (!overlay.isConnected) return;
    overlay.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    const done = () => overlay.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 220);
    openSheetEl = null;
    document.body.classList.remove('sheet-open');
    watchViewport(false);
    if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    onClose?.();
  };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };

  const body = typeof content === 'function' ? content(close) : content;
  // Okienka z formularzem: „Anuluj” i „Zapisz” na górze, obok tytułu (jak w systemowych okienkach iPhone'a) —
  // klawiatura nigdy ich nie zasłania.
  const head = submitLabel
    ? h('div', { class: 'sheet-head' },
      h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
      h('div', { class: 'sheet-head-row' },
        h('button', { type: 'button', class: 'btn btn-ghost sheet-head-cancel', onclick: () => close() }, 'Anuluj'),
        h('h2', { class: 'sheet-title', id: titleId }, title),
        h('button', { type: 'submit', form: formId, class: 'btn btn-primary btn-small sheet-head-submit' }, submitLabel),
      ),
    )
    : [
      h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
      h('h2', { class: 'sheet-title', id: titleId }, title),
    ];
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    head,
    body,
  );
  const overlay = h('div', { class: 'sheet-overlay' }, panel);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  document.body.append(overlay);
  document.body.classList.add('sheet-open');
  watchViewport(true);
  document.addEventListener('keydown', onKey);
  openSheetEl = { overlay, close };
  requestAnimationFrame(() => {
    overlay.classList.add('is-open');
    const first = panel.querySelector('[autofocus], input:not([type=checkbox]), textarea');
    // Na telefonie nie otwieramy klawiatury od razu (chyba że pole ma autofocus).
    if (first && (first.hasAttribute('autofocus') || !matchMedia('(pointer: coarse)').matches)) {
      first.focus({ preventScroll: true });
    } else {
      panel.setAttribute('tabindex', '-1');
      panel.focus({ preventScroll: true });
    }
  });
  return close;
}

export function closeSheet() {
  openSheetEl?.close();
}

/** Prośba o potwierdzenie. Zwraca Promise<boolean>. */
export function confirmSheet({ title, message, confirmLabel = 'Tak', cancelLabel = 'Anuluj', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    openSheet({
      title,
      onClose: () => {
        if (!answered) resolve(false);
      },
      content: (close) => h('div', { class: 'sheet-body' },
        message ? h('p', { class: 'sheet-message' }, message) : null,
        h('div', { class: 'sheet-actions' },
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => close() }, cancelLabel),
          h('button', {
            type: 'button',
            class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
            onclick: () => {
              answered = true;
              resolve(true);
              close();
            },
          }, confirmLabel),
        ),
      ),
    });
  });
}

// ---------- toast (krótki komunikat na dole) ----------

let toastTimer = null;

/** Pokazuje krótki komunikat. Opcjonalnie z przyciskiem (np. „Cofnij”). */
export function toast(message, { actionLabel, onAction, duration = 5000 } = {}) {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = h('div', { id: 'toast-region', class: 'toast-region', role: 'status', 'aria-live': 'polite' });
    document.body.append(region);
  }
  region.replaceChildren();
  clearTimeout(toastTimer);

  const el = h('div', { class: 'toast' },
    h('span', {}, message),
    actionLabel
      ? h('button', {
        type: 'button',
        class: 'toast-action',
        onclick: () => {
          onAction?.();
          hide();
        },
      }, actionLabel)
      : null,
  );
  const hide = () => {
    el.classList.remove('is-visible');
    setTimeout(() => el.remove(), 250);
  };
  region.append(el);
  requestAnimationFrame(() => el.classList.add('is-visible'));
  toastTimer = setTimeout(hide, duration);
}

// ---------- formularze i teksty ----------

export function field(label, control, extraClass = '') {
  return h('label', { class: `field ${extraClass}` },
    h('span', { class: 'field-label' }, label),
    control,
  );
}

/** Polska odmiana: 1 pozycja, 2 pozycje, 5 pozycji. */
export function plural(n, one, few, many) {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
