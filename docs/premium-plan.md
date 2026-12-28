# JazdaPRO 2.0 – plan rozwoju i okres próbny

**Gałąź rozwojowa. Nie wdrażać do produkcji bez akceptacji Bartka.**
Na tym etapie nie aktywujemy Firebase Blaze, prawdziwych płatności ani płatnego hostingu.

## Etap 1 – baza
- 300 pytań treningowych (56 pierwotnych + 244 nowych), 6 kategorii: 154 podstawowe i 146 specjalistycznych. Dodano 4 znaki do katalogu (łącznie 25) i 9 typów schematów oznakowania poziomego.
- Nowe pytania mają status `pending-instructor`: odwołania do przepisów lub zasad bezpieczeństwa, ale nadal wymagają merytorycznej kontroli instruktora/eksperta. Nie przedstawiamy ich jako oficjalnej bazy WORD.
- Zachowane ID obecnych pytań i klucz localStorage. Nowe pytania są oznaczone `tier: "free"` – materiał widoczny w publicznym repozytorium nie jest zabezpieczonym Premium.
- Cel liczbowy osiągnięty (300 pytań). Przed publikacją: kontrola merytoryczna wszystkich 300 pytań, w tym 244 nowych (status pending-instructor), sprawdzenie schematów i testy manualne. Docelową płatną pulę przygotować osobno, po stronie backendu, nie w publicznym HTML.
- Automatyczna walidacja: `node scripts/validate-questions.mjs` (300 pytań, 1000 losowań egzaminu, SVG).
- Test logiki aplikacji: `node scripts/test-app.mjs` (symulowany DOM, zachowanie starego zapisu, SRS, pełny egzamin, katalog i zapis historii).
- Test Service Workera: `node scripts/test-sw.cjs` (symulacja instalacji, izolacji pamięci i dostępu offline).
- Testy w rzeczywistej przeglądarce nadal wymagane (lokalny Chromium był niedostępny). Testy automatyczne nie potwierdzają poprawności merytorycznej pytań.

### Źródła i przegląd
- [Aktualizacja PoRD z 2025 r. (Dz.U. poz. 1676)](https://eli.gov.pl/eli/DU/2025/1676/ogl).
- [Rozporządzenie o warunkach technicznych pojazdów (Dz.U. 2024 poz. 502)](https://eli.gov.pl/eli/DU/2024/502/ogl).
- [Wytyczne ERC 2025 – broszura PRC](https://www.prc.krakow.pl/wp-content/uploads/2026/04/Broszura-ERC-2025-i.pdf), [szczegółowe wytyczne pierwszej pomocy](https://www.prc.krakow.pl/wp-content/uploads/2026/10/wytyczne-ERC-2025_pierwsza-pomoc_i_C.pdf).
- [Pacjent.gov.pl – pomoc po wypadku](https://pacjent.gov.pl/aktualnosc/mojeikp-ratunek-po-wypadku), [PSSE – drgawki](https://www.gov.pl/web/psse-gniezno/instrukcja-postepowania-podczas-napadu-padaczkowego).
- [Prawo o ruchu drogowym, Dz.U. 2024 poz. 1251, z późniejszymi zmianami](https://eli.gov.pl/eli/DU/2024/1251/ogl) – sprawdzać aktualne brzmienie i daty wejścia w życie.
- [Znaki i sygnały drogowe, Dz.U. 2019 poz. 2310, z późn. zm.](https://eli.gov.pl/eli/DU/2019/2310/ogl), w tym [zmiana z 2026 r.](https://eli.gov.pl/eli/DU/2026/133/ogl).
- [Zmiana PoRD z 8.10.2026](https://eli.gov.pl/eli/DU/2026/1466/ogl).
- [GDDKiA – jazda na suwak](https://www.gov.pl/web/gddkia/jazda-na-suwak-bezpieczenstwo-i-plynnosc-ruchu-przypominamy-zasady-i-wskazujemy-bledy).
- [Gov.pl – pierwsza pomoc](https://www.gov.pl/web/poradnikbezpieczenstwa/pierwsza-pomoc), [postępowanie na miejscu zdarzenia](https://www.gov.pl/web/zdrowie/sposob-postepowania-na-miejscu-zdarzenia), [wybrane wypadki](https://www.gov.pl/web/zdrowie/sposob-udzielania-pierwszej-pomocy-w-wybranych-naglych-wypadkach).
- Ogólne pytania o eksploatację samochodu opierają się również na zasadach bezpiecznej obsługi i instrukcji producenta. Wymagają kontroli tak samo jak przepisy.

## Aktualizacja materiału – 28.12.2026 (dev.4)
- Ukierunkowany przegląd autorskich pytań na podstawie wybranego fragmentu podręcznika z 2018 r. oraz aktualnych regulacji. Szczegóły: [przegląd merytoryczny](knowledge-review-2026-12-28.md).
- 320 pytań (164 podstawowe, 156 specjalistycznych), 29 znaków, 56 pytań z diagramem i 13 ćwiczeń skrzyżowań. Zachowano wszystkie dotychczasowe identyfikatory oraz indeksy odpowiedzi.
- To nie jest kompletna urzędowa baza ani pełna recenzja instruktorska. Materiały nie są publikowane na produkcję.

## Etap 2 – funkcje i oferta (prototyp testowy zrealizowany)
Free: dotychczasowe moduły nauki, egzamin, znaki, zapis i dostęp offline. Nie odbieramy dotychczasowych funkcji osobom korzystającym z prototypu.
Premium: rozszerzona zweryfikowana baza, interaktywne skrzyżowania, dodatkowa analityka i indywidualny plan nauki. Proponowana cena jednorazowa 24,99 zł jest do potwierdzenia po pilotażu.

### Funkcje demonstracyjne dostępne w gałęzi rozwojowej
- Osobna sekcja Premium z ekranu Start i Statystyk, bez usuwania istniejących darmowych funkcji. Widoczne określenie DEMO, brak płatności, brak aktywacji okresu próbnego.
- Dzienny plan 10/20/30 unikalnych pytań, opcjonalna data egzaminu, priorytet aktywnych błędów SRS i działów o niższym opanowaniu. Plan odnawia się przy otwarciu następnego dnia, jest stabilny w obrębie dnia. Zmiana celu zachowuje ukończone pytania; odpowiedź na wybrane pytanie poza planem zalicza je również raz (jeżeli plan danego dnia już istnieje). Ukończenie planu nie jest równoznaczne z opanowaniem pytań. Dobór jest regułowy, nie wykorzystuje płatnego AI ani nie prognozuje zdania egzaminu.
- 9 pierwotnych scenariuszy skrzyżowań (aktualnie 13): pierwszeństwo, skręt, A-7, STOP, sygnalizacja, tramwaj i trzy pojazdy. Użytkownik wybiera rzeczywistą kolejność lub jeden pojazd, otrzymuje informację zwrotną z podstawą prawną. Grafiki SVG są samodzielnymi schematami edukacyjnymi i wymagają weryfikacji instruktora przed publikacją. Dane o próbach i ostatniej poprawnej odpowiedzi są przechowywane oddzielnie od puli pytań i symulacji WORD.
- Analityka: dokładne pokrycie bazy, opanowanie, odpowiedzi poprawne i wszystkie próby, aktywne powtórki w każdym dziale, 7-dniowa aktywność, ostatnie maks. 10 egzaminów (średnia ostatnich maks. 5), skuteczność skrzyżowań.
- Zapis modułów w `premium` w istniejącym obiekcie localStorage; zgodność z poprzednimi zapisami wersji 1, eksport/import oraz reset. To są tylko dane edukacyjne i ustawienia – bez flagi uprawnień użytkownika. Przy przejściu na konto i backend potrzebna będzie migracja.
- `node scripts/test-premium.mjs` – test logiki i renderowanego HTML w symulowanym DOM: 13 scenariuszy, kolejność i pojedyncza odpowiedź, brak podwójnego punktowania, niepoprawne próby, plan z SRS, zmiana celu, dzienny rollover, zapis/odczyt, kontrola danych, reset i nawigacja. Pozostałe trzy testy nadal przechodzą. Test fizycznych urządzeń i przegląd merytoryczny pozostają do wykonania.
- **Prototyp nie jest paywallem.** Funkcje demonstracyjne są dostępne w publicznym kodzie; docelowe ograniczenie dostępu i treści płatne wymagają serwera. Nie publikować tej gałęzi jako wersji komercyjnej.
Płatna baza i dostęp do niej NIE mogą być realizowane przez ukrywanie HTML/JavaScript lub flagę localStorage. Publiczny kod może zostać odczytany przez każdego.

## Etap 3–4 – konta i 7 dni Premium gratis
**Dev.5:** implementacja prototypu kont, synchronizacji z kontrolą rewizji, izolacji UID i ograniczonego, jednokrotnego triala z regułami Firestore `request.time` bez Cloud Functions. W dev.6 wpisano publiczną konfigurację osobnego projektu JazdaPRO; Authentication, Firestore, reguły i rzeczywiste testy wymagają jeszcze konfiguracji. Gotowe testy mock oraz skrypt emulatora (emulator nieuruchomiony). Szczegóły: [integracja Firebase](firebase-integration.md). Poniższe założenia docelowe pozostają aktualne; chroniona płatna pula i płatności nie zostały wdrożone.

Planowany mechanizm docelowy:
1. Użytkownik tworzy i weryfikuje konto. Sam wybiera „Aktywuj 7 dni Premium gratis”.
2. Uwierzytelniony backend uruchamia okres próbny **jednorazowo na konto** w transakcji: `trialStartedAt` i `trialExpiresAt` są tworzone przez serwer; koniec = początek + 7 × 24 godziny. Wielokrotne wywołania nie resetują daty.
3. Dostęp sprawdza backend na podstawie tożsamości, czasu serwera i aktualnego uprawnienia. Klient nie może nadać sobie roli Premium, zmieniać statusów ani przedłużać daty.
4. Użytkownik widzi datę końca i pozostający czas. Po wygaśnięciu wraca do Free, ale zachowuje wszystkie swoje wyniki.
5. Bez karty, bez automatycznych opłat i bez automatycznej subskrypcji. Zakup po okresie próbnym jest osobną, wyraźną decyzją użytkownika.
6. Reguła „raz na konto” nie jest gwarancją „raz na osobę”; ewentualne nadużycia ograniczać przez zweryfikowany e-mail i limit aktywacji. Nie zbierać niepotrzebnych danych.
7. W MVP funkcje Free działają offline; płatna pula wymaga weryfikacji online. Późniejsze kontrolowane offline wymaga osobnego projektu (np. krótkiej ważności uprawnień); nie można zagwarantować DRM treści już pobranej na urządzenie.

### Planowany model danych
- `users/{uid}`: podstawowe dane i ustawienia, odczyt właściciela.
- `entitlements/{uid}`: serwerowy status próbny/zakupiony, daty i identyfikator potwierdzenia; klient nie ma prawa zapisu.
- `premiumQuestions/{id}`: prywatna, niedostępna dla niezalogowanego i nieuprawnionego klienta pula; zasady sprawdzane na serwerze.
- `progress/{uid}`: postępy tylko użytkownika; zachowywane także po zakończeniu Premium.
- `paymentEvents/{eventId}`: idempotentne zdarzenia operatora, zapis tylko po weryfikacji webhooka przez serwer.
Przy implementacji zastosować odpowiednie testy reguł Firestore, uprawnień i izolacji kont. Najpierw emulator; do uruchomienia produkcji konieczna decyzja właściciela projektu.

## Etap 5–6
Płatności testowe i zweryfikowany webhook, bez prawdziwych opłat do uzyskania zgody. Przed sprzedażą przenieść stronę z GitHub Pages na hosting dopuszczający zastosowania komercyjne, zweryfikować wymogi prawne i regulaminowe, aktualność pytań, prywatność, działania offline, urządzenia mobilne i proces zakupu/zwrotu. Osobna akceptacja przed scaleniem produkcyjnym.

## Kryteria akceptacji w dalszych etapach
- Użytkownik Free nie pobierze chronionej bazy; użytkownik trial/Premium ma dostęp wyłącznie w dozwolonym czasie.
- Ponowne żądanie aktywacji nie przedłuża okresu; zmiana zegara urządzenia i localStorage nie daje uprawnień.
- Dwa konta nie widzą swoich danych nawzajem.
- Upływ triala nie usuwa postępów i nie uruchamia pobrania opłaty.
- Awaria płatności nie nadaje uprawnień, ponowienie webhooka nie nalicza zakupu drugi raz.
- Stara wersja publiczna pozostaje dostępna do czasu akceptacji testów.
