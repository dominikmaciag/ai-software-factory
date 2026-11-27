# Scenariusz E086 (bonus) — Firstmate: AI Mission Control

Lektor: sklonowany głos autora (ElevenLabs, ta sama konfiguracja co w kursie). Łącznie 9.2 min narracji, 14 segmentów. Na ekranie nie ma stałych napisów o symulacji (decyzja autora), dlatego mówią o niej segmenty 01, 11 i 12.

## 01-otwarcie · Jeden dzień zespołu (23 s) · widok: galaktyka

A co, gdyby zamiast jednego agenta nad zadaniem pracował cały zespół specjalistów? Tak mógłby wyglądać jeden dzień takiego zespołu. Zadania krążą między narzędziami, agenci pracują równolegle, a w pewnym momencie jeden z testów świeci na czerwono. W tym odcinku pokażę ideę Firstmate i moją wizję centrum dowodzenia agentami. Wszystko, co zobaczysz na ekranie, jest przygotowaną symulacją.

## 02-zaloga · 02 · Idea Firstmate (48 s) · widok: zaloga

Zacznijmy od problemu. Jedna sesja agenta robi jedną rzecz naraz. Kiedy otworzysz ich kilka, to Ty stajesz się dyspozytorem: pamiętasz, kto co robi, i sklejasz wyniki. Firstmate odwraca ten układ. Nie jest kolejnym modelem ani aplikacją. Autor nazywa go agent distro, czyli zestawem instrukcji i skryptów, które z jednej zwykłej sesji robią pierwszego oficera. Ty jesteś kapitanem i rozmawiasz tylko z nim. On rozdziela pracę członkom załogi, a każdy z nich to osobna sesja z własną kopią roboczą repozytorium, czyli worktree. Stan zadań leży w plikach na dysku. To wszystko pochodzi z dokumentacji Firstmate. Specjaliści, Jira, GitLab i ekran, który za chwilę zobaczysz, to już moja koncepcja: przykładowa flota i centrum dowodzenia zbudowane wokół tej idei.

## 03-sprint · 03 · Sprint 12 (41 s) · widok: galaktyka

Nasz fikcyjny zespół rozwija platformę do uruchamiania agentów. Trwa sprint dwunasty, a w epicu mamy osiem zadań. Każda planeta to jedno narzędzie zespołu, a małe satelity wokół nich to agenci. Dwa zadania są już zakończone, kilka jest w toku, a trzy czekają w poczekalni na wolnego agenta. Skupimy się na jednej historii: zadaniu sto dwadzieścia cztery, czyli filtrowaniu i eksporcie historii wykonań agentów. Administrator ma wybrać status, na przykład nieudane, i pobrać dokładnie ten sam zestaw do pliku. Jest jeszcze jedna ważna rzecz. Odbiór tej historii blokuje inne zadanie, sto dwadzieścia trzy, które dotyczy izolacji danych między klientami. Product Owner wybiera naszą historię do doprecyzowania.

## 04-doprecyzowanie · 04 · Doprecyzowanie (41 s) · widok: doprecyzowanie

Zanim ktokolwiek napisze linię kodu, analityk czyta kryteria akceptacji i zatrzymuje się na drugim. Eksport ma respektować filtr, ale czy chodzi o bieżącą stronę listy, czy o wszystkie pasujące rekordy? I jaki jest limit? Agent nie zgaduje. Zostawia pytanie w zadaniu i czeka na decyzję człowieka. Product Owner odpowiada: eksportujemy wszystkie pasujące rekordy, najwyżej dziesięć tysięcy, a po przekroczeniu limitu użytkownik dostaje jasny błąd zamiast obciętego pliku. Decyzja trafia do specyfikacji, a kryterium numer dwa dostaje nową treść. To kilka minut, które oszczędzają później cały dzień poprawek, bo każdy agent dostanie ten sam, jednoznaczny opis.

## 05-plan · 05 · Plan techniczny (41 s) · widok: planTech

Teraz Tech Lead. Zapisuje kontrakt, czyli umowę między backendem a frontendem. Jeden adres zwraca listę ze stronicowaniem, drugi eksport do pliku, już bez stronicowania. Dopisuje też decyzję architektoniczną: lista i eksport mają budować zapytanie z tych samych kryteriów. Zapamiętaj to zdanie, bo za chwilę ktoś o nim zapomni. Historia zostaje podzielona na cztery podzadania: backend, frontend, testy i weryfikację uprawnień. Zostaje jeszcze blokada. Zadanie sto dwadzieścia trzy nie jest skończone, więc naszej historii nie wolno jeszcze odebrać ani scalić. Pisać kod już jednak można, bo kontrakt jest uzgodniony. Historia przechodzi do kolumny gotowe do pracy.

## 06a-przydzial · 06 · Praca równoległa (20 s) · widok: galaktyka

Kapitan zleca historię pierwszemu oficerowi, a ten przydziela dwa pierwsze podzadania. Karta opuszcza poczekalnię. Backend A i Frontend A dostają osobne sesje i osobne kopie repozytorium, więc nie wchodzą sobie w drogę. Wystarczy najechać na agenta, żeby zobaczyć, nad którym zadaniem pracuje, w jakim katalogu i który plik zmienił przed chwilą.

## 06b-kod · 06 · Praca równoległa (24 s) · widok: kodIde

Backend pisze w Javie kontroler, serwis i eksporter pliku. Frontend w Angularze dodaje filtr statusu i przycisk pobierania. W naszym przykładowym przebiegu obaj pracują równolegle na podstawie tego samego kontraktu. Izolacja zmian ogranicza konflikty, ale całkowicie ich nie eliminuje. W tym samym czasie tester przygotowuje scenariusze, na razie bez żadnych wyników, bo nie ma jeszcze czego uruchomić.

## 06c-flota · 06 · Praca równoległa (23 s) · widok: galaktyka

Reszta sprintu też nie stoi. Zadanie sto dwadzieścia trzy przechodzi review, testy i odbiór, więc blokada naszej historii znika. Wolny inżynier baz danych bierze z poczekalni kolejne zadanie. W panelu floty widać to jednym spojrzeniem: kto pracuje, nad którym zadaniem, kto skończył i kto czeka. Przed południem oba podzadania są gotowe, a pierwszy oficer składa je na jednej gałęzi.

## 07-mr-ci · 07 · MR i CI (51 s) · widok: mrCi

I tu pierwszy oficer się zatrzymuje. Opublikowanie zmian to decyzja człowieka, więc czeka na kapitana. Kapitan zatwierdza publikację i powstaje merge request numer dwieście czterdzieści osiem, a historia przechodzi do przeglądu kodu. Rusza pipeline. Budowanie przechodzi, ale testy już nie. Jeden z nich mówi wprost: spodziewałem się trzech wierszy, dostałem dwanaście. Eksport z filtrem nieudane zwrócił wszystkie wykonania klienta zamiast trzech. Niezależny reviewer znajduje przyczynę w kodzie. Metoda eksportu przyjmuje status, ale w ogóle go nie używa. Reviewer zostawia komentarz dokładnie przy tej linii i prosi o poprawkę. Sam fakt, że agent zakończył pracę, nie oznacza, że zadanie zostało wykonane poprawnie. Karta wraca z przeglądu kodu do kolumny w trakcie i to jest zupełnie normalna część procesu.

## 08-poprawka · 08 · Poprawka (46 s) · widok: poprawka

Backend A wraca do swojego podzadania. Poprawka jest mała: eksport ma budować zapytanie z tych samych kryteriów co lista, dokładnie tak, jak zapisał to Tech Lead. Przy okazji dochodzi kontrola limitu i test, który będzie pilnował tego błędu w przyszłości. Powstaje nowa wersja kodu z nowym identyfikatorem. I tu ważna zasada: nowa wersja unieważnia stare wyniki. Poprzedni pipeline i poprzednie review dotyczyły starego kodu, więc wszystko uruchamiamy od nowa. Drugi pipeline jest zielony na wszystkich etapach, a test widzi trzy wiersze. Autor poprawki odpowiada w dyskusji jednym zdaniem i wskazuje nową wersję. Reviewer czyta aktualny kod, a nie ten sprzed godziny, i dopiero wtedy zatwierdza zmianę. Dowody zawsze należą do konkretnej wersji kodu.

## 09-testy · 09 · Testy (38 s) · widok: testyQa

Zatwierdzony kod to jeszcze nie sprawdzona funkcja. Review odpowiada na pytanie, czy kod jest dobrze napisany. Testy akceptacyjne odpowiadają na inne: czy użytkownik dostanie to, co zamówił. Tester uruchamia osiem przypadków. Każdy jest przypisany do kryterium akceptacji i do aktualnej wersji kodu. W aplikacji testowej filtr nieudane pokazuje trzy rekordy, a pobrany plik ma trzy wiersze i nagłówek. Są też testy negatywne, czyli sprawdzenie, czego zrobić się nie da. Użytkownik bez uprawnień dostaje odmowę. Klient A nie widzi rekordów klienta B. Przekroczenie limitu kończy się jasnym błędem. Osiem na osiem. Historia przechodzi do kolumny do odbioru.

## 10-odbior · 10 · Odbiór i scalenie (44 s) · widok: odbior

Zostały dwie decyzje i obie należą do ludzi. Pierwsza jest biznesowa. Product Owner sam sprawdza funkcję w aplikacji testowej: ustawia filtr, pobiera plik i przyjmuje historię. Druga jest techniczna. Kapitan zatwierdza scalenie zmian do głównej gałęzi. To dwie różne zgody i nie warto ich łączyć w jeden przycisk. Zielony pipeline nie zamyka zadania. Potrzebujemy aktualnego review, testów akceptacyjnych, odbioru i zgody na scalenie. Dopiero gdy wszystko jest spełnione, zmiana zostaje scalona, a nasza karta trafia do kolumny zakończone. Bez wdrożenia na produkcję, bo to byłaby kolejna, osobna decyzja. W dokumentacji Firstmate ta zasada jest zapisana wprost: bez słowa kapitana nie ma scalenia.

## 11-mission-control · 11 · Mission Control (71 s) · widok: galaktyka

Wróćmy do widoku z góry. To nie jest oficjalny interfejs Firstmate. To moja koncepcja warstwy, która mogłaby pokazywać stan zapisany przez orkiestrator i dodatkowe dane z narzędzi. Sam Firstmate ma własną, prostszą tablicę floty, generowaną jednym poleceniem. Tutaj cały sprint jest jedną mapą, a każdy impuls na trajektorii to konkretne zdarzenie z naszego dnia: przydział, nowa wersja kodu, wynik testu. W przeglądzie sprintu widzę wszystko naraz. Pięć z ośmiu zadań jest zakończonych, dwa są w trakcie, a jedno nadal czeka w poczekalni. Epic zostaje otwarty i nikt nie udaje, że jest inaczej. Kiedy wybieram jedno zadanie, reszta przygasa i zostaje jego pełna droga przez wszystkie narzędzia. Radar ryzyka pokazuje tylko to, co wymaga uwagi. Teraz jest pusty, ale mogę cofnąć czas. W powtórce przesuwam zegar na kilka minut po dwunastej i znów widzę nieudany pipeline oraz zmianę odesłaną do poprawki. Jedno rozróżnienie jest tu ważne. Stan zadań to fakty zapisane w plikach. Czas, tokeny i koszt to telemetria, którą trzeba dopiero zebrać. Liczby na ekranie są przykładowe i nie mówią nic o wydajności Firstmate.

## 12-final · 12 · Co zostaje (39 s) · widok: galaktyka

Co zostaje z tego dnia? Trzy zadania zakończone, w tym nasza historia z filtrem i eksportem. Jeden błąd złapany przez test i review, zanim zobaczył go użytkownik. Cztery decyzje podjęte przez ludzi, każda we właściwym momencie. I dwa zadania, które jutro pójdą dalej. Największą wartością orkiestracji nie jest liczba agentów, ale możliwość kontroli ich odpowiedzialności, zależności i wyników. Pamiętaj, że oglądałeś symulację: to koncepcja, a nie test Firstmate. Link do repozytorium Firstmate znajdziesz w opisie. A w kursie AI Software Factory pokazuję krok po kroku, jak takie mechanizmy zbudować samodzielnie. Do zobaczenia w kolejnym odcinku.
