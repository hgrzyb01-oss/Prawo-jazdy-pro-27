# JazdaPRO — abonament 9,99 zł/mies. (projekt testowy, dev.10)

Decyzja właściciela: 9,99 PLN miesięcznie, automatyczne odnowienie po świadomym zakupie; dotychczasowe 7 dni osobnego okresu próbnego bez karty, bez automatycznej zmiany na płatny. Wybór rekomendowany: Stripe Checkout + Stripe Billing + Customer Portal. Start od kart obsługujących płatności cykliczne. BLIK/P24 tylko po sprawdzeniu rzeczywistej dostępności metody cyklicznej dla konta i Checkout; nie obiecujemy ich w abonamencie. Własny formularz danych kart nie jest potrzebny.

## Stan
- Osobna gałąź rozwojowa. Nie wdrażaj na działający publiczny pilotaż. Nie zmieniaj reguł w jego Firebase. Testy są lokalne i w emulatorze; nie wykonano transakcji Stripe, nie skonfigurowano produkcyjnych kluczy.
- Moduł functions wyłącznie do oddzielnego projektu Firebase i Stripe Sandbox. Twarda blokada obecnego projektu JazdaPRO (naukapro-4f80c), kluczy live oraz zdarzeń live. Produkt 999 groszy PLN, miesięcznie, bez dowolnej ceny z klienta. Płatności wyłącznie gdy serwer potwierdzi upływ 7 dni triala.
- Klient pokazuje przyciski testowe tylko gdy konfiguracja oddzielnego projektu jawnie zawiera billingSandbox: true. Nie należy używać tego flagowania w produkcji; produkcyjny checkout nie istnieje w tej wersji.
- Webhook podpisany przez Stripe, pobiera aktualny stan subskrypcji i ostatniej faktury. Przyznaje dostęp dopiero po zapłacie prawidłowej faktury za bieżący okres, nie po przekierowaniu. Odczyt uprawnień jest ograniczony do własnego UID, klient nie może ich zapisać. Osobne sondy trial i paid. Blokada współbieżności, brak wydłużania uprawnień przy duplikacie webhooka; aktualizacja jest projekcją bieżącego stanu. Anulowanie z końcem okresu zachowuje opłacony czas. Brak zapłaty nie przedłuża dostępu. Zwrot pełny, chargeback lub wykrycie duplikatu subskrypcji w sandboxie kieruje konto do ręcznej weryfikacji; produkcyjna obsługa wyjątków (częściowe zwroty, spory, kredyty, rabaty, proration i uzgadnianie) wymaga pełnych testów i decyzji.
- Nie przechowujemy numeru karty w Firebase ani w aplikacji. Stripe przetwarza ją w swoim hostowanym formularzu. Mapowanie customer ID ↔ UID w kolekcjach tylko dla backendu, dokument uprawnień nie zawiera danych płatniczych.
- Uwaga: limit 100 subskrypcji klienta powoduje blokadę/konieczność przeglądu, nie automatyczną zgodę. Portal musi mieć konfigurację anulowania po końcu okresu, bez zmian produktu/ilości. Wymagany test ponowień, awarii po utworzeniu sesji, konkurencyjnych checkoutów, zwrotów i opóźnionych zdarzeń na prawdziwym sandboxie.
- Warunki handlowe, podatki, potwierdzenie zamówienia/odbiorcy, reklamacje, odstąpienie od umowy, aktualizacja polityki prywatności i retencji danych księgowych muszą być gotowe przed produkcją. To nie jest porada prawna ani potwierdzenie zgodności.

## Krok 1 — konto Stripe
Zarejestruj konto na https://dashboard.stripe.com/register (Polska). Zweryfikuj e-mail. Do testów wybierz Sandbox; NIE włączaj Live. Nie przesyłaj kluczy tajnych w czacie, e-mailu ani repozytorium. Do prawdziwych wypłat Stripe wymaga weryfikacji tożsamości i typu działalności.

## Krok 2 — produkt testowy
W Sandbox utwórz produkt „JazdaPRO Premium”, cenę cykliczną 9,99 PLN co miesiąc (999 groszy), bez Stripe triala, kuponów, dodatkowych opłat, automatycznych podatków w teście. Trial zachowuje Firebase. Włącz Customer Portal i możliwość anulowania na koniec opłaconego okresu. Skopiuj wyłącznie niesekretny identyfikator testowego obiektu Price (price_...). Do pracy developerskiej użyj testowego klucza sk_test_... i podpisu webhooka whsec_... wyłącznie jako sekrety backendu.

## Krok 3 — oddzielna infrastruktura testowa (po akceptacji kosztów)
Cloud Functions w Firebase wymaga Blaze. Ustaw alerty budżetowe; to nie jest bezwzględny limit wydatków. Nie aktualizuj planu w obecnym projekcie. Utwórz osobny Firebase projekt sandbox, osobne konta testowe, Firestore, Auth Google i autoryzowaną domenę osobnej aplikacji testowej. W jego pliku config ustaw własne dane i billingSandbox: true. Pamiętaj, że klient powinien wskazywać tylko ten nowy projekt. Lokalny test emulatora nie wymaga płatnego planu; wdrożenie funkcji w chmurze wymaga zgody użytkownika.

W CLI, po samodzielnym zalogowaniu i ustawieniu nowego projektu, przejrzyj target i skonfiguruj sekrety:
- firebase functions:secrets:set STRIPE_SANDBOX_SECRET --project TWOJ_ODDZIELNY_SANDBOX
- firebase functions:secrets:set STRIPE_SANDBOX_WEBHOOK_SECRET --project TWOJ_ODDZIELNY_SANDBOX
- Podaj parametry STRIPE_SANDBOX_PRICE_ID, JAZDAPRO_SANDBOX_PROJECT, JAZDAPRO_SANDBOX_RETURN_URL przy wdrożeniu (adres HTTPS bez query/hash).
- Wdróż do nowego projektu reguły i funkcje (firebase deploy --only firestore:rules,functions:billing-sandbox --project TWOJ_ODDZIELNY_SANDBOX). Nie wykonuj w obecnym projekcie.
- Stripe Sandbox: dodaj podpisany endpoint webhooka jazdaproStripeWebhook, region europe-west1; zaznacz checkout.session.completed, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid, invoice.payment_failed, invoice.payment_action_required, charge.refunded, charge.dispute.created. Sekret konfigurujesz już po utworzeniu endpointu, a funkcje ponownie wdrażasz.
- Do testów utwórz testowy UID z trialem zakończonym ponad 7 dni temu (zmiana wyłącznie przez admina w tym nowym projekcie). Sprawdź checkout, powrót bez płatności, testowe karty, 30-dniowe okresy kalendarzowe Stripe, odnowienie przez test clock, nieudaną fakturę, anulowanie, duplikaty, podpis, próbę dostępu gościa, separację kont, refund/dispute i usunięcie danych. Weryfikuj na serwerze, nie tylko UI.

## Koszty orientacyjne (29.12.2026)
Stripe standardowa karta EOG 1,5% + 1 PLN za skuteczną transakcję; Billing pay-as-you-go 0,7% wolumenu. Przy 9,99 PLN około 1,22 PLN opłaty łącznie, około 8,77 PLN przed podatkami, innymi kosztami, zwrotami i ewentualnymi opłatami za pozostałe metody. Nie aktywowano płatnych usług.

Źródła:
- https://stripe.com/en-pl/payments/pricing
- https://stripe.com/en-pl/billing/subscriptions/pricing
- https://firebase.google.com/docs/tutorials/payments-stripe
- https://firebase.google.com/docs/functions/config-env
- https://prawakonsumenta.uokik.gov.pl/prawo-do-informacji/sprzedaz-poza-lokalem-i-na-odleglosc/
