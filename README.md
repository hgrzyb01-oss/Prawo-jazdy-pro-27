# JazdaPRO PWA 1.1

## Uruchomienie na GitHub Pages

1. Rozpakuj archiwum.
2. Przenieś `index.html`, `manifest.json`, `sw.js` i cały katalog `icons` do głównego katalogu repozytorium (nie zmieniaj nazw ani układu).
3. W repozytorium włącz **Settings → Pages → Deploy from a branch**, wybierz odpowiednią gałąź i folder `/ (root)`.
4. Otwórz adres GitHub Pages przez HTTPS. Po pierwszym udanym uruchomieniu aplikacja automatycznie zapisze swój interfejs i zasoby do pamięci offline. W ustawieniach JazdaPRO pojawi się informacja o gotowości trybu offline.
5. Zainstaluj aplikację z ustawień JazdaPRO lub menu przeglądarki. Na iOS/iPadOS użyj Safari → Udostępnij → Do ekranu początkowego.

## Sprawdzenie offline

Po pierwszym uruchomieniu online zaczekaj, aż aplikacja będzie gotowa do pracy offline, wyłącz internet i ponownie otwórz tę samą aplikację. Dashboard, pytania, egzamin, SVG, fiszki, statystyki i lokalny zapis działają bez połączenia. Linki do zewnętrznych aktów prawnych wymagają internetu.

**Uwaga:** zapis postępów jest powiązany z adresem witryny w przeglądarce. Przed przejściem z lokalnego pliku HTML lub innej domeny wyeksportuj postępy do JSON i zaimportuj je na nowej witrynie. Instalacja PWA wymaga bezpiecznego hostingu HTTPS (lub lokalnego localhost podczas developmentu). Dostępność systemowego polecenia instalacji zależy od przeglądarki. Nie jest to aplikacja ze sklepów Play ani App Store.

## Aktualizacje

Przy kolejnej publikacji zmień stałą `VERSION` w `sw.js` na nową wersję. Service Worker pobierze nowy komplet plików i usunie tylko starsze cache JazdaPRO w tym samym zakresie. Nie usuwa postępów z localStorage.
