// Start aplikacji i prosty routing oparty o adres po znaku # (np. #/koszyki).

import * as data from './data.js';
import { icon, h, toast, plural } from './ui.js';
import { ui } from './state.js';
import { todayKey } from './dates.js';
import { applyTheme } from './theme.js';
import * as dayView from './views/day.js';
import * as weekView from './views/week.js';
import * as basketsView from './views/baskets.js';
import * as settingsView from './views/settings.js';

const ROUTES = {
  dzien: dayView,
  tydzien: weekView,
  koszyki: basketsView,
  ustawienia: settingsView,
};
const DEFAULT_ROUTE = 'dzien';

const viewEl = document.getElementById('view');
let current = null; // { name, module }

function routeName() {
  const name = location.hash.replace(/^#\/?/, '').split('/')[0];
  return ROUTES[name] ? name : DEFAULT_ROUTE;
}

function updateNav(name) {
  document.querySelectorAll('.segmented a').forEach((a) => {
    const active = a.dataset.route === name;
    a.classList.toggle('is-active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const pairs = [['nav-baskets', 'koszyki'], ['nav-settings', 'ustawienia']];
  for (const [id, route] of pairs) {
    const el = document.getElementById(id);
    el.classList.toggle('is-active', name === route);
    if (name === route) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  }
}

async function render() {
  const name = routeName();
  const module = ROUTES[name];
  const changedRoute = current?.name !== name;
  if (changedRoute) {
    current?.module.unmount?.();
    current = { name, module };
    updateNav(name);
    viewEl.dataset.view = name;
    window.scrollTo(0, 0);
  }
  await module.render(viewEl, { firstRender: changedRoute });
}

/** Ponowne rysowanie po zmianie danych, z zachowaniem fokusu w polu tekstowym. */
async function rerender() {
  const active = document.activeElement;
  const focusKey = active?.dataset?.focusKey;
  await render();
  if (focusKey) {
    const el = viewEl.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`);
    el?.focus({ preventScroll: true });
  }
}

// ---------- reguły dat: powrót niewykonanych i zmiana dnia ----------

let currentDay = todayKey();

/** Niewykonane jednorazowe pozycje z minionych dni wracają do koszyków (delikatny komunikat). */
async function returnPast() {
  showReturned(await data.returnPastUndone());
}

function showReturned(n) {
  if (n === 1) toast('1 pozycja wróciła do koszyka');
  else if (n > 1) toast(`${n} ${plural(n, 'pozycja wróciła', 'pozycje wróciły', 'pozycji wróciło')} do koszyków`);
}

/** Wywoływane co minutę i po powrocie do aplikacji — reaguje na północ. */
async function checkDayChange() {
  const now = todayKey();
  if (now === currentDay) return;
  const previous = currentDay;
  currentDay = now;
  if (ui.selectedDate === previous) ui.selectedDate = now; // „dziś” idzie za kalendarzem
  await returnPast();
  data.notify();
}

// ---------- praca offline i aktualizacje (service worker) ----------

function showUpdateBanner(worker) {
  if (document.getElementById('update-banner')) return;
  const banner = h('div', { id: 'update-banner', class: 'update-banner', role: 'status' },
    h('span', {}, 'Dostępna nowa wersja'),
    h('button', {
      type: 'button',
      class: 'btn btn-primary btn-small',
      onclick: () => worker.postMessage('SKIP_WAITING'),
    }, 'Odśwież'),
  );
  document.body.append(banner);
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    // Nowa wersja już czeka (np. pobrana przy poprzednim otwarciu).
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(worker);
      });
    });
    // Po stuknięciu „Odśwież” nowa wersja przejmuje stronę — przeładowujemy raz.
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    // Sprawdzaj aktualizacje przy powrocie do aplikacji.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch (err) {
    console.warn('Service worker niedostępny:', err);
  }
}

async function start() {
  document.getElementById('nav-baskets').append(icon('basket'));
  document.getElementById('nav-settings').append(icon('gear'));

  try {
    await data.init();
  } catch (err) {
    console.error(err);
    viewEl.replaceChildren(
      h('div', { class: 'empty-card' },
        h('p', {}, 'Nie udało się otworzyć danych w tej przeglądarce.'),
        h('p', { class: 'muted' }, 'Spróbuj odświeżyć stronę. W trybie prywatnym Safari zapis może być niedostępny.'),
      ),
    );
    return;
  }

  applyTheme((await data.getSettings()).theme);

  let scheduled = false;
  data.onChange(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(async () => {
      scheduled = false;
      await rerender();
    });
  });

  // Najpierw porządki w datach (żeby nie mignęły stare wpisy), potem widok, potem komunikat.
  const returned = await data.returnPastUndone();
  window.addEventListener('hashchange', render);
  await render();
  showReturned(returned);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkDayChange();
  });
  window.addEventListener('focus', checkDayChange);
  window.addEventListener('pageshow', checkDayChange);
  setInterval(checkDayChange, 60 * 1000);

  registerServiceWorker();
}

start();
