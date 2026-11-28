# Planer z koszykami – instrukcja dla agenta

Przeczytaj cały ten dokument przed rozpoczęciem pracy. To specyfikacja aplikacji, którą masz zbudować od zera w bieżącym folderze.

---

## 1. Kontekst i cel

Budujesz osobistą aplikację do planowania tygodnia metodą „koszyków”. Długie listy przytłaczają użytkownika. Pomagają mu: wyraźny podział kolorami, estetyka, minimalizm i lekkie „przeciągnij i upuść”.

Zasada metody: **minimalizm i równowaga**. Nie planujemy 30 rzeczy dziennie. Plan ma być dopasowany do własnego tempa i pokazywać równowagę między obszarami życia.

Ton aplikacji: spokojny, życzliwy, bez presji. **Żadnego karania**: żadnych czerwonych alarmów za niewykonane rzeczy, żadnych „serii” do stracenia, żadnych wyrzutów.

Użytkownik jest **początkujący** w programowaniu. Komunikuj się z nim prostym językiem, po polsku.

---

## 2. Platforma i technologia

- **PWA** (Progressive Web App), używana głównie na iPhonie (Safari → „Dodaj do ekranu początkowego”), ale ma działać też w przeglądarce na Macu.
- **Czysty HTML + CSS + JavaScript (moduły ES), bez kroku budowania** (bez Vite, Reacta, npm build itp.). Ma się dać otworzyć przez prosty serwer plików.
- Drag and drop: **SortableJS**, zapisany lokalnie w `vendor/` (nie z CDN). Natywne HTML5 drag and drop nie działa dobrze na ekranach dotykowych iOS.
- Dane: **IndexedDB** (przez mały własny moduł `store.js`). Wywołaj `navigator.storage.persist()`.
- **Zero zewnętrznych zapytań sieciowych**: żadnych CDN, Google Fonts, analityki, kont ani logowania. Wszystkie dane zostają na urządzeniu (to bardzo prywatne informacje).
- Nie dodawaj frameworków ani narzędzi budowania bez zgody użytkownika.

Proponowana struktura:
```
index.html
manifest.webmanifest
sw.js
css/styles.css
js/app.js
js/store.js
js/views/...        (widok dnia, tygodnia, koszyków, ustawień)
vendor/sortable.min.js
icons/              (ikona SVG + PNG 180, 192, 512)
README.md
AGENTS.md
CLAUDE.md
```

---

## 3. Koszyki

Na start aplikacja tworzy 5 koszyków (użytkownik może je edytować, zmieniać kolejność, dodawać nowe i usuwać):

| # | Nazwa | Emoji | Opis (pokazywany jako podpowiedź) | Domyślnie „powtarzalne” |
|---|---|---|---|---|
| 1 | Ogarnianie świata | 🌎 | Codzienne obowiązki: praca, nauka, umówione spotkania | wyłączone |
| 2 | Reset i równowaga | ⚖️ | Regulatory: rzeczy, które uspokajają, porządkują emocje, pomagają przy głodach | **włączone** |
| 3 | Karmienie siebie | 🍥 | Nagrody i realne przyjemności: dowód, że doceniam siebie | wyłączone |
| 4 | Łączę się | 🤝 | Kontakt z ludźmi: rodzina, znajomi, spotkania | wyłączone |
| 5 | Trzymam kurs | ⛴️ | Trzeźwienie i zdrowienie: terapia, mityngi, dzienniczek | wyłączone |

Każdy koszyk ma: nazwę, emoji, kolor akcentu, opis, ustawienie „domyślnie powtarzalne” i kolejność.

**Przykładowe pozycje na start** (wstaw je przy pierwszym uruchomieniu, z możliwością usunięcia; w ustawieniach daj przycisk „Wyczyść przykłady”):
- 🌎: Praca, Wizyta u dentysty, Koszenie trawy, Zakupy spożywcze, Wymiana kół, Wizyta w serwisie, Sprzątanie łazienki
- ⚖️: Zimny prysznic, Spacer z psem, 30 przysiadów, Czytanie książki, 15 minut medytacji, Przejażdżka autem, Rysowanie, Podcast, Telefon do znajomego, Rolki
- 🍥: Nowa obudowa do telefonu, Nowe spodnie, Wycieczka na Maltę, Nowy rower, Zapisać się na hiszpański, Kawa na dachu wieżowca, Obiad w restauracji
- 🤝: Odwiedzić rodzinę, Zadzwonić do przyjaciela, Kawa z przyjaciółką, Kino ze znajomym
- ⛴️: Psychoterapia, Mityng AA, Dzienniczek wdzięczności, Tabela głodów

---

## 4. Pozycje (czynności)

Każda pozycja w koszyku ma:
- tytuł (wymagany),
- przełącznik **„Powtarzalne”** (ikonka ↻ na karcie):
  - domyślna wartość pochodzi z ustawienia koszyka (w „Reset i równowaga” włączone, w pozostałych wyłączone),
  - użytkownik może ją zmienić przy każdej pozycji,
- opcjonalną krótką notatkę.

Zachowanie:
- **Pozycja jednorazowa** po przeciągnięciu do dnia **znika z koszyka** (jest „zaplanowana”).
- **Pozycja powtarzalna** po przeciągnięciu **zostaje w koszyku** i można ją wrzucić do wielu dni (także kilka razy).
- Szybkie dodawanie: pole „+ Dodaj” na górze każdego koszyka (wpisz i Enter).
- Edycja i usuwanie pozycji (usuwanie z potwierdzeniem).

---

## 5. Plan dnia: 3 kolorowe sekcje

Każdy dzień ma 3 sekcje-pojemniki, do których upuszcza się pozycje:

| Sekcja | Kolor | Propozycja (tło / akcent) |
|---|---|---|
| Codzienna aktywność | pomarańczowy | `#FFE8D1` / `#F28C38` |
| Czas dla siebie | zielony | `#E0F3DF` / `#4FA865` |
| Sen | błękitny | `#DDEEFB` / `#5AAAE0` |

- Sekcje to wyraźne, zaokrąglone, delikatnie zabarwione obszary. Kolor sekcji jest najważniejszym elementem wizualnym dnia.
- Karta pozycji w planie pokazuje: emoji koszyka, cienki pasek w kolorze koszyka, tytuł, ikonkę ↻ (jeśli powtarzalna) i pole do odhaczenia.
- Kolory koszyków dobierz tak, żeby **nie myliły się z kolorami sekcji** i miały dobry kontrast. Propozycja: 🌎 `#4F6D9A` (stalowy granat), ⚖️ `#8B7BC8` (lawenda), 🍥 `#D9739B` (malinowy róż), 🤝 `#C9A227` (musztardowy), ⛴️ `#2F7F8F` (morski). Możesz je poprawić, jeśli kontrast będzie słaby.
- Kolejność pozycji w sekcji można zmieniać przeciąganiem.

### Delikatna podpowiedź o minimalizmie
Gdy w jednym dniu jest więcej niż **N pozycji** (domyślnie 6, do zmiany w ustawieniach, z możliwością wyłączenia), pokaż małą, życzliwą informację, np. „Sporo tego na jeden dzień. Pamiętaj o swoim tempie 🙂”. **Nie blokuj** dodawania.

---

## 6. Przeciąganie i interakcje

- Przeciąganie **z koszyka do sekcji dnia** (w widoku dnia i tygodnia).
- Przeciąganie **między sekcjami i między dniami**.
- Przeciągnięcie **z planu z powrotem do koszyka** = odplanowanie (pozycja jednorazowa wraca do koszyka; dla powtarzalnej po prostu znika wpis z planu).
- Na dotyku: start przeciągania po krótkim przytrzymaniu (SortableJS: `delay` ok. 200 ms, `delayOnTouchOnly: true`), żeby nie kolidowało z przewijaniem. Wyłącz zaznaczanie tekstu i menu przytrzymania na kartach (`-webkit-user-select: none; -webkit-touch-callout: none;`).
- **Alternatywa bez przeciągania** (ważne dla wygody na telefonie): stuknięcie pozycji w koszyku otwiera arkusz „Dodaj do planu” z wyborem dnia i sekcji.
- Wyraźny stan „podniesionej” karty i podświetlenie sekcji, nad którą jest karta.
- Odhaczanie: stuknięcie w pole wyboru. Krótka, przyjemna animacja (subtelna). Szanuj `prefers-reduced-motion`.
- Cofnij: po usunięciu lub odplanowaniu pokaż na kilka sekund „Cofnij”.

---

## 7. Widoki

Przełącznik u góry: **Dzień | Tydzień**. Tydzień zaczyna się w poniedziałek. Daty i nazwy dni po polsku.

### Widok dnia (domyślny na telefonie)
- Pasek 7 dni (pn–nd) z nawigacją ← → między tygodniami i przyciskiem „Dziś”.
- Pod spodem 3 duże sekcje wybranego dnia.
- Na dole **szuflada koszyków**: zakładki z emoji koszyków (przewijane poziomo), pod nimi pozycje wybranego koszyka. Szufladę można zwinąć i rozwinąć.

### Widok tygodnia
- Telefon: 7 dni jeden pod drugim, każdy z 3 kompaktowymi kolorowymi pasami (sekcjami).
- Szeroki ekran (Mac): 7 kolumn obok siebie, koszyki w panelu bocznym.
- Szuflada koszyków działa tak samo jak w widoku dnia.

### Koszyki
- Ekran zarządzania koszykami: edycja nazwy, emoji, koloru, opisu, ustawienia „domyślnie powtarzalne”, kolejności; dodawanie i usuwanie (z potwierdzeniem).
- W każdym koszyku zwijana sekcja **„Zrobione (liczba)”** z historią wykonanych pozycji jednorazowych (z datą). To ważne: szczególnie w „Karmieniu siebie” ma być widoczny dowód, że użytkownik się docenia.

### Ustawienia
- Limit podpowiedzi o liczbie pozycji (N, włącz/wyłącz).
- Eksport danych do pliku JSON i import z pliku (z potwierdzeniem nadpisania).
- „Wyczyść przykłady”.
- Motyw: jasny / ciemny / systemowy.

---

## 8. Reguły dat i stanów (bardzo ważne)

Model danych (propozycja):
- `Basket { id, name, emoji, color, description, defaultRepeatable, order }`
- `Item { id, basketId, title, note, repeatable, createdAt, completedAt|null }`
- `PlanEntry { id, itemId, date (YYYY-MM-DD, lokalna strefa), section ('activity'|'self'|'sleep'), done, doneAt, order }`

Reguły:
1. Pozycja jednorazowa jest widoczna w koszyku tylko wtedy, gdy **nie ma** aktywnego wpisu w planie i nie jest wykonana.
2. Odhaczenie wpisu pozycji jednorazowej ustawia `completedAt`. Pozycja trafia do „Zrobione” w swoim koszyku. Odznaczenie cofa to.
3. **Niewykonane pozycje z minionych dni (jednorazowe i powtarzalne) wracają do koszyka**: przy otwarciu aplikacji i przy zmianie dnia usuń nieodhaczone wpisy z dat wcześniejszych niż dziś. Pokaż delikatny komunikat, np. „2 pozycje wróciły do koszyków”. Bez czerwonego koloru i bez wyrzutów.
4. Pozycje powtarzalne: wpisy w planie są niezależne od siebie. Nieodhaczone wpisy z minionych dni także znikają z planu (zmiana na prośbę użytkownika); odhaczone zostają w historii dnia.
5. Usunięcie pozycji z koszyka usuwa też jej przyszłe wpisy w planie (z potwierdzeniem, które o tym informuje).
6. Wszystkie daty liczone w lokalnej strefie czasowej użytkownika (Europe/Warsaw), nie w UTC.

---

## 9. Wygląd i dostępność

- Spokojny, estetyczny, minimalistyczny styl: dużo przestrzeni, zaokrąglone rogi, delikatne cienie, mało tekstu.
- Font systemowy (`-apple-system, system-ui`), bez zewnętrznych fontów.
- Cele dotykowe min. 44×44 px.
- Tryb jasny i ciemny (sekcje i koszyki muszą być czytelne w obu).
- Puste stany z krótkim, życzliwym tekstem (np. pusta sekcja: „Przeciągnij tu coś z koszyka”).
- Dobry kontrast tekstu (WCAG AA).
- iOS: `viewport-fit=cover`, obsługa `safe-area-inset`, meta `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-touch-icon`.

---

## 10. PWA

- `manifest.webmanifest`: nazwa „Planer z koszykami”, krótka nazwa „Koszyki”, `display: standalone`, kolory motywu, ikony.
- Ikona: zaprojektuj prostą ikonę SVG (np. 5 kolorowych kółek lub stylizowany koszyk w kolorach koszyków) i wygeneruj PNG 180, 192 i 512.
- `sw.js`: cache aplikacji (app shell), działanie offline, wersjonowanie cache. Przy nowej wersji pokaż „Dostępna nowa wersja: odśwież”.

---

## 11. Repozytorium i współpraca wielu agentów

Projekt będzie edytowany na zmianę przez różnych agentów AI (Claude Code, Codex, Antigravity).
- Na początku zrób `git init` i pierwszy commit.
- Commituj po każdym etapie z czytelnym opisem po polsku.
- Utwórz **`AGENTS.md`** z zasadami projektu (technologia, struktura, kolory, reguły z sekcji 8, zakaz zewnętrznych zapytań, język polski) oraz **`CLAUDE.md`**, który zawiera jedną linię: odsyłacz do `AGENTS.md` (żeby zasady były w jednym miejscu).
- `README.md` dla początkującego: jak uruchomić lokalnie, jak zainstalować na iPhonie, jak zrobić kopię zapasową danych.

---

## 12. Etapy pracy

Pracuj etapami. Po każdym: commit, krótkie podsumowanie dla użytkownika prostym językiem i instrukcja „jak to sprawdzić”.

1. Szkielet projektu, `store.js` (IndexedDB), domyślne koszyki i przykłady, ekran koszyków z dodawaniem i edycją pozycji.
2. Widok dnia: 3 sekcje, szuflada koszyków, przeciąganie, arkusz „Dodaj do planu”, odhaczanie.
3. Widok tygodnia (telefon i szeroki ekran).
4. Reguły dat: powrót niewykonanych do koszyków, „Zrobione”, cofanie, podpowiedź o minimalizmie.
5. PWA: manifest, ikony, service worker, offline.
6. Ustawienia: eksport/import JSON, motyw, limit, czyszczenie przykładów.
7. Publikacja (patrz niżej).

---

## 13. Uruchamianie i publikacja

- **Lokalnie na Macu**: `python3 -m http.server 8000` w folderze projektu, potem `http://localhost:8000`.
  Uwaga: na iPhonie przez adres IP w sieci Wi-Fi aplikacja się otworzy, ale service worker nie zadziała (wymaga HTTPS). To normalne przy testach.
- **Publikacja (HTTPS, wymagane do instalacji na iPhonie)**: przygotuj i opisz krok po kroku publikację na **GitHub Pages** (darmowe). Prowadź użytkownika za rękę: założenie repozytorium, wysłanie kodu, włączenie Pages, otwarcie adresu w Safari i „Dodaj do ekranu początkowego”.
- W README wyjaśnij, że dane są tylko na telefonie i warto co jakiś czas robić eksport JSON.

---

## 14. Kryteria gotowości

- [ ] 5 domyślnych koszyków z emoji, kolorami i przykładami; można je edytować, dodawać i usuwać.
- [ ] Przełącznik „Powtarzalne” działa; w „Reset i równowaga” domyślnie włączony, w pozostałych wyłączony.
- [ ] Jednorazowa pozycja znika z koszyka po zaplanowaniu; powtarzalna zostaje.
- [ ] Przeciąganie działa palcem na iPhonie: koszyk → sekcja, sekcja → sekcja, dzień → dzień, plan → koszyk.
- [ ] Alternatywa bez przeciągania (arkusz „Dodaj do planu”) działa.
- [ ] Widok dnia i tygodnia z przełącznikiem; tydzień od poniedziałku; polskie nazwy.
- [ ] Niewykonane pozycje z minionych dni (także powtarzalne) wracają do koszyka, bez czerwieni i wyrzutów.
- [ ] „Zrobione” w każdym koszyku pokazuje historię.
- [ ] Podpowiedź o minimalizmie pojawia się powyżej limitu i nie blokuje.
- [ ] Działa offline, instaluje się na ekranie iPhone'a, ma ikonę.
- [ ] Eksport i import JSON działają.
- [ ] Brak jakichkolwiek zapytań do zewnętrznych serwerów.
- [ ] Jasny i ciemny motyw czytelne.

---

## 15. Referencja wizualna

W folderze projektu (tylko lokalnie, plik nie jest publikowany) jest plik **`referencja.png`** z makietą ekranu. Wzoruj na nim **styl wizualny**: matowe szkło (glassmorphism), delikatny gradient tła (brzoskwinia, mięta, błękit), półprzezroczyste karty z cienką jasną ramką, lekka, elegancka typografia, spokojny klimat.
- Z obrazu bierz tylko styl. Układ, funkcje i teksty bierz z tej specyfikacji.
- Nagłówki sekcji („Codzienna aktywność”, „Czas dla siebie”, „Sen”) są samym tekstem, **bez ikon**.
- Każda karta pozycji pokazuje **emoji swojego koszyka** (🌎, ⚖️, 🍥, 🤝 lub ⛴️), nie jedną wspólną ikonę.
- Zadbaj o czytelność tekstu na półprzezroczystym tle (kontrast WCAG AA) i dobry wygląd w trybie ciemnym.
- Efekt rozmycia (`backdrop-filter`) stosuj oszczędnie, żeby aplikacja działała płynnie na iPhonie.

---

## 16. Zasady komunikacji z użytkownikiem

- Pisz po polsku, prosto, bez żargonu (a jeśli musisz użyć terminu, wyjaśnij go jednym zdaniem).
- Przed decyzjami, które trudno cofnąć, albo przed odejściem od tej specyfikacji: zapytaj.
- Jeśli coś w tej specyfikacji jest niejasne lub sprzeczne, zapytaj, zanim zaczniesz dany etap.
