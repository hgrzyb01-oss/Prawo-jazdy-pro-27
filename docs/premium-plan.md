# JazdaPRO 2.0 – plan rozwoju i okres próbny

**Gałąź rozwojowa. Nie wdrażać do produkcji bez akceptacji Bartka.**
Na tym etapie nie aktywujemy Firebase Blaze, prawdziwych płatności ani płatnego hostingu.

## Etap 1 – baza
- 120 pytań treningowych (56 zachowanych wcześniej + 64 nowych), 6 kategorii.
- Nowe pytania mają status `pending-instructor`: odwołania do przepisów lub zasad bezpieczeństwa, ale nadal wymagają merytorycznej kontroli instruktora/eksperta. Nie przedstawiamy ich jako oficjalnej bazy WORD.
- Zachowane ID obecnych pytań i klucz localStorage. Nowe pytania są oznaczone `tier: "free"` – materiał widoczny w publicznym repozytorium nie jest zabezpieczonym Premium.
- Cel: co najmniej 300 rzetelnych pytań po kontroli merytorycznej, nie mnożenie parafraz tego samego pytania. Docelową płatną pulę przygotować osobno, po stronie backendu, nie w publicznym HTML.
- Automatyczna walidacja: `node scripts/validate-questions.mjs`.

### Źródła i przegląd
- [Prawo o ruchu drogowym, Dz.U. 2024 poz. 1251, z późniejszymi zmianami](https://eli.gov.pl/eli/DU/2024/1251/ogl) – sprawdzać aktualne brzmienie i daty wejścia w życie.
- [Znaki i sygnały drogowe, Dz.U. 2019 poz. 2310, z późn. zm.](https://eli.gov.pl/eli/DU/2019/2310/ogl), w tym [zmiana z 2026 r.](https://eli.gov.pl/eli/DU/2026/133/ogl).
- [Zmiana PoRD z 8.10.2026](https://eli.gov.pl/eli/DU/2026/1466/ogl).
- [GDDKiA – jazda na suwak](https://www.gov.pl/web/gddkia/jazda-na-suwak-bezpieczenstwo-i-plynnosc-ruchu-przypominamy-zasady-i-wskazujemy-bledy).
- [Gov.pl – pierwsza pomoc](https://www.gov.pl/web/poradnikbezpieczenstwa/pierwsza-pomoc), [postępowanie na miejscu zdarzenia](https://www.gov.pl/web/zdrowie/sposob-postepowania-na-miejscu-zdarzenia), [wybrane wypadki](https://www.gov.pl/web/zdrowie/sposob-udzielania-pierwszej-pomocy-w-wybranych-naglych-wypadkach).
- Ogólne pytania o eksploatację samochodu opierają się również na zasadach bezpiecznej obsługi i instrukcji producenta. Wymagają kontroli tak samo jak przepisy.

## Etap 2 – funkcje i oferta
Free: dotychczasowe moduły nauki, egzamin, znaki, zapis i dostęp offline. Nie odbieramy dotychczasowych funkcji osobom korzystającym z prototypu.
Premium: rozszerzona zweryfikowana baza, interaktywne skrzyżowania, dodatkowa analityka i indywidualny plan nauki. Proponowana cena jednorazowa 24,99 zł jest do potwierdzenia po pilotażu.
Płatna baza i dostęp do niej NIE mogą być realizowane przez ukrywanie HTML/JavaScript lub flagę localStorage. Publiczny kod może zostać odczytany przez każdego.

## Etap 3–4 – konta i 7 dni Premium gratis
Planowany mechanizm, nie aktywna funkcja:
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
