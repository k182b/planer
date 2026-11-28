// Widok dnia: pasek tygodnia, 3 kolorowe sekcje i szuflada koszyków.

import * as data from '../data.js';
import { h } from '../ui.js';
import { ui } from '../state.js';
import { weekDays, todayKey, formatLong, fromKey, DAY_SHORT } from '../dates.js';
import { buildDrawer } from './drawer.js';
import { weekNav, sectionList, mountPlanPage, unmountPlanPage, goToDate, isBusyDay, paceHint, backupReminder } from './plan-common.js';

export async function render(root) {
  const date = ui.selectedDate;
  const days = weekDays(date);
  const today = todayKey();

  const [weekPlan, drawer, settings, reminder] = await Promise.all([
    data.getPlanForDates(days),
    buildDrawer(),
    data.getSettings(),
    data.backupReminderState(),
  ]);
  const plan = weekPlan[date];

  const strip = h('div', { class: 'week-strip' },
    days.map((d) => {
      const count = Object.values(weekPlan[d]).reduce((n, list) => n + list.length, 0);
      return h('div', { class: 'day-pill-wrap', 'data-drop-zone': '' },
        h('button', {
          type: 'button',
          class: `day-pill${d === today ? ' is-today' : ''}${d === date ? ' is-selected' : ''}`,
          'aria-current': d === date ? 'date' : null,
          'aria-label': `${formatLong(d)}${count ? `, ${count} w planie` : ''}`,
          onclick: () => goToDate(d),
        },
        h('span', { class: 'day-pill-name' }, DAY_SHORT[fromKey(d).getDay()]),
        h('span', { class: 'day-pill-num' }, fromKey(d).getDate()),
        h('span', { class: `day-pill-dot${count ? ' has-items' : ''}`, 'aria-hidden': 'true' }),
        ),
        h('div', { class: 'pill-drop', dataset: { drop: 'day', date: d } }),
      );
    }),
  );

  const isPast = date < today;
  const sections = h('div', { class: 'day-sections' },
    data.SECTIONS.map((s) => h('section', {
      class: `plan-section sec-${s.id}`,
      'data-drop-zone': '',
      'aria-label': s.name,
    },
    h('h2', { class: 'plan-section-title' }, s.name),
    sectionList(date, s.id, plan[s.id], { isPast, empty: 'Przeciągnij tu coś z koszyka' }),
    )),
  );

  mountPlanPage(root, {
    head: [
      h('h1', { class: 'page-title' }, formatLong(date)),
      weekNav(date, { todayActive: date === today }),
    ],
    main: [
      strip,
      reminder ? backupReminder(reminder) : null,
      isBusyDay(plan, settings) ? paceHint() : null,
      sections,
    ],
    drawer,
  });
}

export function unmount() {
  unmountPlanPage();
}
