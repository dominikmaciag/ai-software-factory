# Kontrakt API produktu zwroty

Wspólny dokument repozytoriów `zwroty-backend` i `zwroty-frontend`. Ten sam plik leży w obu; zmiana w jednym wymaga tej samej zmiany w drugim. Nazwy typów i pól są częścią kontraktu: backend ma rekordy o tych nazwach w pakiecie `pl.asf.zwroty.web`, frontend ma interfejsy o tych samych nazwach w `src/app/zwrot/zwrot.model.ts`.

## POST /api/zwroty

Zgłoszenie zwrotu. Treść żądania: `ZgloszenieZwrotu`.

| Pole | Typ | Uwagi |
|---|---|---|
| `numerZamowienia` | tekst | wymagany, do 30 znaków |
| `kwota` | liczba | wymagana, większa od zera, najwyżej dwa miejsca po przecinku, najwyżej 10000 |
| `powod` | tekst | do 200 znaków |

Odpowiedzi: `201` z zapisanym zwrotem (`id`, `numerZamowienia`, `kwota`, `powod`); `400` z komunikatem tekstowym, gdy zgłoszenie jest błędne.

## GET /api/zwroty?numerZamowienia={numer}

Historia zwrotów jednego zamówienia. Parametr `numerZamowienia` jest wymagany: niepusty, do 30 znaków. Numer jest brany dosłownie, bez przycinania spacji; numer z samych spacji jest pusty.

Odpowiedź `200`: `HistoriaZwrotow`.

| Pole | Typ | Uwagi |
|---|---|---|
| `numerZamowienia` | tekst | dosłownie numer z zapytania |
| `zwroty` | lista `PozycjaHistorii` | w kolejności zgłoszenia, czyli rosnąco według `id`; pusta lista, gdy zamówienie nie ma zwrotów |
| `suma` | liczba | suma kwot z listy, zawsze z dwoma miejscami po przecinku (`0.00` dla pustej listy); liczy ją backend na typie dziesiętnym |

`PozycjaHistorii`:

| Pole | Typ | Uwagi |
|---|---|---|
| `id` | liczba całkowita | identyfikator zwrotu |
| `kwota` | liczba | zawsze z dwoma miejscami po przecinku (`20.00`, nie `20`) |
| `powod` | tekst | zwrot zgłoszony bez powodu ma tu pusty tekst `""`, nigdy `null` |

Przykład:

```json
{
  "numerZamowienia": "ZAM-17",
  "zwroty": [
    { "id": 1, "kwota": 149.99, "powod": "Za mały rozmiar" },
    { "id": 2, "kwota": 20.00, "powod": "Uszkodzone opakowanie" }
  ],
  "suma": 169.99
}
```

Odpowiedź `400` z komunikatem tekstowym (zwykły tekst, nie JSON): brak parametru, numer pusty albo dłuższy niż 30 znaków. Zamówienie bez zwrotów to `200` z pustą listą, nie `404`.

Adresy `POST /api/zwroty` i `GET /api/zwroty/{id}` działają bez zmian. Schemat bazy się nie zmienia: historia czyta istniejącą tabelę `zwroty`.

Podział pracy: backend dostarcza ten adres, a ekran historii powstaje w repozytorium frontendu osobnym zadaniem z tego samego wymagania. Wymaganie jest odebrane dopiero wtedy, gdy obie połowy są ukończone.

## Ekran historii (frontend)

Ekran pokazuje kwoty tak, jak przyszły w odpowiedzi, w zapisie `149,99 zł` (dwa miejsca po przecinku, przecinek dziesiętny, waluta). Sumy nie liczy sam: pokazuje pole `suma`. Zapytanie wysyła dopiero przycisk, nie samo wpisywanie numeru. Zapytania z pustym albo za długim numerem nie wysyła; każdy inny numer idzie do API dosłownie, razem ze spacjami na brzegach. Gdy zamówienie nie ma zwrotów, pokazuje komunikat `Brak zwrotów dla tego zamówienia` i sumę `0,00 zł`. Gdy API odpowie błędem, pokazuje komunikat `Nie udało się pobrać historii zwrotów` i chowa poprzednią listę. Po nowym zapytaniu na ekranie są tylko zwroty zamówienia z ostatniej odpowiedzi.

Elementy ekranu mają stałe identyfikatory, po których znajdują je testy i sonda trasy: element główny widoku `historia`, pole numeru `historia-numer`, przycisk `pokaz-zwroty`, lista `historia-lista` z wierszami klasy `zwrot`, suma `historia-suma`, komunikat `historia-komunikat`. Widok historii to komponent `HistoriaComponent` (`app-historia`) pokazany na stronie pod formularzem zwrotu. Element `historia` leży w tej samej kolumnie co formularz (ta sama szerokość i te same marginesy boczne) i ma tę samą czcionkę; pole i przycisk wyglądają jak w formularzu. Style widoku są w jego własnym pliku `historia.component.css`.

To, co opisuje ten rozdział, sprawdzają testy w `src/app/zwrot/historia.component.spec.ts`. Budowa kodu (serwis `ZwrotService`, interfejsy w `zwrot.model.ts`) wynika z zasad repozytorium frontendu i nie jest osobnym kryterium akceptacji.
