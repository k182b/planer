# Zasady projektu „Planer z koszykami”

Ten plik jest jedynym źródłem zasad dla wszystkich agentów AI (Claude Code, Codex, Antigravity).
Pełna specyfikacja: `PROMPT-planer-koszyki.md`. Referencja wyglądu: `referencja.png` (tylko lokalnie, nie w repozytorium).

**Prywatność repozytorium:** repozytorium może być publiczne. Nie dodawaj do niego danych osobowych (imion, informacji o zdrowiu użytkownika), plików `*.prywatny.md`, `referencja.png` ani kopii `planer-koszyki-*.json` — są w `.gitignore`.

## Język i ton
- Kod, komentarze i commity: komentarze i opisy commitów **po polsku**.
- Teksty w aplikacji po polsku, spokojne, życzliwe, bez presji.
- **Żadnego karania**: bez czerwonych alarmów, bez „serii”, bez wyrzutów. Niewykonane rzeczy pokazujemy neutralnie.
- Użytkownik jest początkujący: tłumacz prosto, bez żargonu.

## Technologia (nie zmieniać bez zgody użytkownika)
- PWA, czysty HTML + CSS + JavaScript (moduły ES). **Bez kroku budowania**, bez npm, bez frameworków.
- Drag and drop: SortableJS 1.15.6 zapisany lokalnie w `vendor/sortable.min.js` (globalny `window.Sortable`, ładowany zwykłym `<script>`), opcje: `forceFallback`, `delay: 200`, `delayOnTouchOnly`.
- Dane: IndexedDB przez `js/store.js`. Logika domenowa w `js/data.js`.
- **Zero zewnętrznych zapytań sieciowych**: żadnych CDN, Google Fonts, analityki, kont, logowania. Dane zostają na urządzeniu.
- Font systemowy (`-apple-system, system-ui`).
- Uruchamianie: `python3 serve.py` (serwer bez cache, tylko 127.0.0.1) → `http://localhost:8000`.

## Struktura
```
index.html            powłoka aplikacji (nagłówek, kontener widoku)
css/styles.css        cały wygląd (tokeny kolorów na :root, tryb jasny/ciemny)
js/app.js             start, routing (#/dzien, #/tydzien, #/koszyki, #/ustawienia)
js/store.js           niskopoziomowa obsługa IndexedDB
js/data.js            operacje na koszykach, pozycjach, planie, ustawieniach
js/seed.js            domyślne koszyki i przykładowe pozycje
js/dates.js           daty w lokalnej strefie (YYYY-MM-DD), polskie nazwy
js/backup.js          zapis kopii do pliku (ustawienia i przypominajka)
js/theme.js           motyw (jasny/ciemny/system), zapis także w localStorage
js/ui.js              pomocniki DOM: h(), arkusze (sheet), potwierdzenia, toasty
js/state.js           stan interfejsu (wybrany dzień, szuflada) — wspólny dla widoków
js/dnd.js             przeciąganie (SortableJS); pojemniki rozpoznawane po data-drop
js/views/*.js         widoki: day, week, baskets, settings
js/views/drawer.js    szuflada koszyków (dzień i tydzień; od 1100 px szerokości panel boczny)
js/views/plan-common.js  wspólne dla dnia i tygodnia: karta wpisu, nawigacja tygodnia, układ strony
js/views/item-sheets.js  arkusze: edycja pozycji, „Dodaj do planu”, opcje wpisu
vendor/               biblioteki zewnętrzne zapisane lokalnie
icons/                ikony PWA (icon.svg + PNG)
manifest.webmanifest  opis aplikacji do instalacji
sw.js                 service worker: praca offline i aktualizacje
serve.py              lokalny serwer do testów (bez cache)
```

## Model danych (IndexedDB `planer-koszyki`)
- `baskets`: `{ id, name, emoji, color, description, defaultRepeatable, order, example?, deletedAt|null }`
- `items`: `{ id, basketId, title, note, repeatable, createdAt, completedAt|null, example?, deletedAt|null }`
- `plan`: `{ id, itemId, date 'YYYY-MM-DD', section 'activity'|'self'|'sleep', done, doneAt, order }`
- `meta`: pary klucz–wartość (`seeded`, `settings`, `lastExportAt`, `firstUseAt`, `backupSnoozeUntil`).
- Przypominajka o kopii: karta w widoku dnia, gdy od ostatniej kopii (albo pierwszego użycia) minęło `settings.backupReminderDays` dni (7/14/30, 0 = wyłączone) i są własne dane; „Później” chowa ją na 3 dni.
- Kopia zapasowa: JSON `{ app: 'planer-koszyki', format: 1, exportedAt, baskets, items, plan, settings }`; import zawsze przez `parseBackup()` (sprawdza i czyści dane).

Usuwanie koszyków i pozycji jest **miękkie** (`deletedAt`), żeby historia minionych dni dalej się wyświetlała i żeby działało „Cofnij”.

## Reguły dat i stanów (bardzo ważne)
1. Pozycja jednorazowa jest widoczna w koszyku tylko gdy **nie ma** aktywnego wpisu w planie i nie jest wykonana.
2. Odhaczenie wpisu pozycji jednorazowej ustawia `completedAt` → pozycja trafia do „Zrobione” w swoim koszyku. Odznaczenie cofa to.
3. Niewykonane pozycje z minionych dni — **jednorazowe i powtarzalne** — **wracają do koszyka**: przy otwarciu aplikacji i przy zmianie dnia usuwamy wszystkie nieodhaczone wpisy z dat wcześniejszych niż dziś. Delikatny komunikat, bez czerwieni. Odhaczone wpisy zostają w historii dnia.
4. Pozycje powtarzalne: wpisy w planie są niezależne (jedna pozycja może być w wielu dniach). Nieodhaczone wpisy z minionych dni też znikają z planu (decyzja użytkownika, zmiana względem pierwotnej specyfikacji).
5. Usunięcie pozycji usuwa też jej przyszłe (od dziś, nieodhaczone) wpisy w planie — z potwierdzeniem, które o tym mówi.
6. Wszystkie daty w **lokalnej strefie** użytkownika (Europe/Warsaw), nigdy w UTC. Używaj `js/dates.js`, nie `toISOString()`.

## Kolory
Sekcje dnia (tło / akcent):
- Codzienna aktywność `#FFE8D1` / `#F28C38`
- Czas dla siebie `#E0F3DF` / `#4FA865`
- Sen `#DDEEFB` / `#5AAAE0`

Koszyki (domyślne): 🌎 `#4F6D9A`, ⚖️ `#8B7BC8`, 🍥 `#D9739B`, 🤝 `#C9A227`, ⛴️ `#2F7F8F`.

## Wygląd
- Matowe szkło (glassmorphism), delikatny gradient tła (brzoskwinia, mięta, błękit), półprzezroczyste karty z cienką jasną ramką.
- `backdrop-filter` oszczędnie (wydajność na iPhonie).
- Kontrast tekstu WCAG AA, cele dotykowe min. 44×44 px, tryb jasny i ciemny, `prefers-reduced-motion`.
- Motyw domyślnie **zgodnie z systemem** (decyzja użytkownika); ręczny wybór jasny/ciemny w ustawieniach.
- Nagłówki sekcji dnia to sam tekst, bez ikon. Karta pozycji pokazuje emoji swojego koszyka.

## PWA i service worker (`sw.js`)
- **Po każdej zmianie plików aplikacji podbij `VERSION` w `sw.js`** — inaczej zainstalowana aplikacja na telefonie nie zobaczy zmian.
- Nowy plik JS/CSS/ikonę dopisz do listy `ASSETS` w `sw.js`.
- Na localhost SW działa „najpierw sieć” (widać świeże zmiany), po publikacji „najpierw pamięć” (szybko, offline).
- Nowa wersja nie przełącza się sama: aplikacja pokazuje „Dostępna nowa wersja · Odśwież”.
- Ikony: źródło `icons/icon.svg`; PNG (180, 192, 512) generowane z niego (`qlmanage -t -s 1024` + `sips -z`).

## Praca w repozytorium
- Commit po każdym etapie, opis po polsku.
- Nie dodawaj frameworków, narzędzi budowania ani zależności sieciowych bez zgody użytkownika.
- Przed decyzjami trudnymi do cofnięcia albo odejściem od specyfikacji: zapytaj użytkownika.
