// Stan interfejsu wspólny dla widoków (wybrany dzień, szuflada koszyków).
// Drobne preferencje (otwarta szuflada, wybrany koszyk) pamiętamy w localStorage.

import { todayKey } from './dates.js';

const KEY = 'planer-ui';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const saved = load();

export const ui = {
  selectedDate: todayKey(),
  drawerOpen: saved.drawerOpen ?? true,
  activeBasketId: saved.activeBasketId ?? null,
  justToggledEntry: null, // do krótkiej animacji odhaczenia
};

export function saveUi() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      drawerOpen: ui.drawerOpen,
      activeBasketId: ui.activeBasketId,
    }));
  } catch {
    // np. tryb prywatny — trudno, nic się nie stanie
  }
}
