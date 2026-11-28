// Domyślne koszyki i przykładowe pozycje tworzone przy pierwszym uruchomieniu.

export const DEFAULT_BASKETS = [
  {
    key: 'swiat',
    name: 'Ogarnianie świata',
    emoji: '🌎',
    color: '#4F6D9A',
    description: 'Codzienne obowiązki: praca, nauka, umówione spotkania',
    defaultRepeatable: false,
    examples: [
      'Praca', 'Wizyta u dentysty', 'Koszenie trawy', 'Zakupy spożywcze',
      'Wymiana kół', 'Wizyta w serwisie', 'Sprzątanie łazienki',
    ],
  },
  {
    key: 'reset',
    name: 'Reset i równowaga',
    emoji: '⚖️',
    color: '#8B7BC8',
    description: 'Regulatory: rzeczy, które uspokajają, porządkują emocje, pomagają przy głodach',
    defaultRepeatable: true,
    examples: [
      'Zimny prysznic', 'Spacer z psem', '30 przysiadów', 'Czytanie książki',
      '15 minut medytacji', 'Przejażdżka autem', 'Rysowanie', 'Podcast',
      'Telefon do znajomego', 'Rolki',
    ],
  },
  {
    key: 'karmienie',
    name: 'Karmienie siebie',
    emoji: '🍥',
    color: '#D9739B',
    description: 'Nagrody i realne przyjemności: dowód, że doceniam siebie',
    defaultRepeatable: false,
    examples: [
      'Nowa obudowa do telefonu', 'Nowe spodnie', 'Wycieczka na Maltę', 'Nowy rower',
      'Zapisać się na hiszpański', 'Kawa na dachu wieżowca', 'Obiad w restauracji',
    ],
  },
  {
    key: 'lacze',
    name: 'Łączę się',
    emoji: '🤝',
    color: '#C9A227',
    description: 'Kontakt z ludźmi: rodzina, znajomi, spotkania',
    defaultRepeatable: false,
    examples: ['Odwiedzić rodzinę', 'Zadzwonić do przyjaciela', 'Kawa z przyjaciółką', 'Kino ze znajomym'],
  },
  {
    key: 'kurs',
    name: 'Trzymam kurs',
    emoji: '⛴️',
    color: '#2F7F8F',
    description: 'Trzeźwienie i zdrowienie: terapia, mityngi, dzienniczek',
    defaultRepeatable: false,
    examples: ['Psychoterapia', 'Mityng AA', 'Dzienniczek wdzięczności', 'Tabela głodów'],
  },
];

/** Paleta do wyboru koloru koszyka (nie myli się z kolorami sekcji dnia). */
export const BASKET_PALETTE = [
  '#4F6D9A', '#8B7BC8', '#D9739B', '#C9A227', '#2F7F8F',
  '#8D6E63', '#B5654A', '#5C6BC0', '#9C5B8F', '#607D8B',
];
