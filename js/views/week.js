// Widok tygodnia: 7 dni (na telefonie jeden pod drugim, na szerokim ekranie w kolumnach),
// każdy z 3 kompaktowymi kolorowymi pasami. Szuflada koszyków działa jak w widoku dnia.

import * as data from '../data.js';
import { h } from '../ui.js';
import { ui } from '../state.js';
import { weekDays, todayKey, fromKey, DAY_NAMES, MONTHS_GEN } from '../dates.js';
import { buildDrawer } from './drawer.js';
import { weekNav, sectionList, mountPlanPage, unmountPlanPage, isBusyDay, paceHint } from './plan-common.js';

const SHORT = { activity: 'Aktywność', self: 'Dla siebie', sleep: 'Sen' };
let scrolledFor = null; // tydzień, dla którego już przewinęliśmy do „dziś”

export async function render(root) {
  const date = ui.selectedDate;
  const days = weekDays(date);
  const today = todayKey();
  const [weekPlan, drawer, settings] = await Promise.all([data.getPlanForDates(days), buildDrawer(), data.getSettings()]);

  const grid = h('div', { class: 'week-grid' }, days.map((d) => dayColumn(d, weekPlan[d], today, settings)));

  mountPlanPage(root, {
    head: [
      h('h1', { class: 'page-title' }, 'Tydzień'),
      weekNav(date, { todayActive: days.includes(today) }),
    ],
    main: [grid],
    drawer,
  });

  // Przy pierwszym wejściu na telefonie przewiń do dzisiejszego dnia.
  if (scrolledFor !== days[0]) {
    scrolledFor = days[0];
    const todayEl = root.querySelector('.week-day.is-today');
    if (todayEl && matchMedia('(max-width: 1099px)').matches && todayEl !== root.querySelector('.week-day')) {
      todayEl.scrollIntoView({ block: 'start', behavior: 'instant' }); // scroll-margin-top zostawia miejsce na pasek
    }
  }
}

function dayColumn(d, plan, today, settings) {
  const dt = fromKey(d);
  const name = DAY_NAMES[dt.getDay()];
  const isPast = d < today;
  const classes = ['week-day', 'glass'];
  if (d === today) classes.push('is-today');
  if (isPast) classes.push('is-past');

  return h('section', { class: classes.join(' '), 'aria-label': `${name}, ${dt.getDate()} ${MONTHS_GEN[dt.getMonth()]}` },
    h('button', {
      type: 'button',
      class: 'week-day-head',
      title: 'Otwórz ten dzień',
      onclick: () => {
        ui.selectedDate = d;
        location.hash = '#/dzien';
      },
    },
    h('span', { class: 'week-day-name' }, name[0].toUpperCase() + name.slice(1)),
    h('span', { class: 'week-day-num' }, dt.getDate()),
    d === today ? h('span', { class: 'today-badge' }, 'dziś') : null,
    ),
    isBusyDay(plan, settings) ? paceHint({ compact: true }) : null,
    data.SECTIONS.map((s) => h('div', {
      class: `band sec-${s.id}`,
      'data-drop-zone': '',
    },
    h('span', { class: 'band-label' }, SHORT[s.id]),
    sectionList(d, s.id, plan[s.id], { isPast, empty: '' }),
    )),
  );
}

export function unmount() {
  scrolledFor = null;
  unmountPlanPage();
}
