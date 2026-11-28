# Planer z koszykami

Osobista aplikacja do planowania tygodnia metodą „koszyków”. Spokojna, minimalistyczna, bez presji.
Działa w przeglądarce (iPhone, Mac), także bez internetu, i nie wysyła żadnych danych do sieci.

## Twoje dane

- Wszystko zapisuje się **tylko na Twoim urządzeniu** (w pamięci przeglądarki, tzw. IndexedDB).
- Nie ma kont ani logowania. Nikt poza Tobą nie widzi tych danych — także wtedy, gdy kod aplikacji jest publiczny.
- Dane z iPhone'a nie przenoszą się same na Maca (i odwrotnie).
- Dane **nie znikną**, jeśli zapomnisz o kopii. Kopia przyda się, gdy usuniesz ikonę aplikacji z ekranu (iOS kasuje wtedy jej dane) albo zmienisz telefon.
- Zainstalowana aplikacja ma osobną pamięć niż Safari, więc czyszczenie danych Safari najpewniej jej nie dotyka — ale na wszelki wypadek przed takim czyszczeniem zrób kopię.
- **Kopia zapasowa:** Ustawienia (⚙︎) → „Eksportuj do pliku”. Na iPhonie wybierz „Zachowaj w Plikach” (np. iCloud Drive). Na Macu plik trafi do Pobranych.
- **Przywracanie:** Ustawienia → „Wczytaj z pliku” → wybierz plik `planer-koszyki-RRRR-MM-DD.json`.
- Warto robić kopię np. raz na tydzień lub dwa. Planer sam delikatnie przypomni o tym w widoku dnia (częstotliwość zmienisz albo wyłączysz w Ustawieniach).

## Jak uruchomić na Macu (do testów)

1. Otwórz aplikację **Terminal**.
2. Wpisz `cd ` (ze spacją na końcu), przeciągnij folder projektu do okna Terminala i naciśnij Enter.
3. Uruchom serwer (mały program, który „podaje” pliki przeglądarce):
   ```bash
   python3 serve.py
   ```
   Uruchamiaj go **w folderze projektu**. Ten serwer jest widoczny tylko na tym Macu i pilnuje, żeby przeglądarka zawsze pokazywała najnowszą wersję.
   Błąd `Address already in use` oznacza, że serwer już działa (np. w innym oknie Terminala).
4. Otwórz w przeglądarce **http://localhost:8000**.
5. Żeby zatrzymać serwer, wróć do Terminala i naciśnij `Ctrl + C`.

## Publikacja w internecie (GitHub Pages)

Instalacja na iPhonie wymaga adresu `https://`. Darmowo zapewnia go GitHub Pages.
Publiczny będzie tylko **kod** aplikacji — Twoje wpisy zostają w telefonie.

1. **Konto:** załóż konto na github.com (najlepiej z neutralną nazwą, bez imienia i nazwiska — nazwa będzie w adresie strony).
2. **Repozytorium:** na GitHubie kliknij „+” → „New repository”, nazwa np. `planer`, widoczność **Public**, bez README. Kliknij „Create repository”.
3. **Wysłanie kodu:** w Terminalu, w folderze projektu (zamień `NAZWA` na swoją nazwę użytkownika):
   ```bash
   git remote add origin https://github.com/NAZWA/planer.git
   git push -u origin main
   ```
4. **Włączenie strony:** w repozytorium „Settings” → „Pages” → „Build and deployment”: Source „Deploy from a branch”, Branch `main`, folder `/ (root)` → „Save”. Po 1–2 minutach strona będzie pod adresem `https://NAZWA.github.io/planer/`.

### Aktualizacje

Po każdej zmianie (i podbiciu `VERSION` w `sw.js`):
```bash
git push
```
Po chwili aplikacja na telefonie pokaże „Dostępna nowa wersja” i przycisk **Odśwież**.

## Instalacja na iPhonie

1. Otwórz adres `https://NAZWA.github.io/planer/` w **Safari**.
2. Stuknij przycisk **Udostępnij** (kwadrat ze strzałką) → **Dodaj do ekranu początkowego** → **Dodaj**.
3. Otwieraj planer ikoną „Koszyki” z ekranu — działa na cały ekran i bez internetu.

Uwaga: dane w Safari i w zainstalowanej aplikacji są osobne. Używaj ikony z ekranu początkowego.

Na Macu w Chrome też możesz ją zainstalować: ikona instalacji po prawej stronie paska adresu.
