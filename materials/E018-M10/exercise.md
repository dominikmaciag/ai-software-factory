# Ćwiczenie E018 — nowy stan bez zmiany silnika

## 1. Stan `self-review` tylko w definicji

W `orchestrator/workflows/zadanie.json` dodaj między `implementacja` a `testy` stan:

```json
{ "id": "self-review", "rola": "developer", "schemat": "review", "maks_prob": 1, "limit_s": 300, "budzet_usd": 1.0, "rollback": false,
  "prompt": "Stan workflow: SELF-REVIEW. Zadanie: {{zadanie}}. Pobierz zmienione pliki narzędziem MCP checkpoint_workflow (projekt: {{projekt}}, zadanie: {{zadanie_id}}) i zleć developerowi przegląd własnego diffu według checklisty review-java. Nie zmieniaj kodu. Raport według schematu: werdykt OK albo POPRAWKI." }
```

Uruchom `node scripts/doctor.mjs` (sprawdzenie 8h musi przejść) i zadanie na małym wymaganiu. Pokaż checkpoint z pięcioma stemplami i odpowiedz: co silnik musiał wiedzieć o nowym stanie? (Nic: stan to dane.)

## 2. Zabij i wznów

W trakcie stanu `testy` zabij proces (`taskkill /PID <pid> /T /F` albo Ctrl+C). Uruchom `asf resume`. Zapisz: które stany silnik pominął, czy wznowił sesję, czy zrobił rollback (nie powinien: `testy` ma `rollback: false`).

## 3. Budżet zamiast czasu

Ustaw `budzet_usd: 0.05` dla stanu `implementacja` i uruchom. Jaki `subtype` wraca w wyniku SDK, jak silnik to zapisał w checkpoincie, czy rollback zadziałał? Potem `--odblokuj` z normalnym budżetem.

## 4. Pytanie o zgodę (do notatki)

Zgoda człowieka jest dziedziczona przez kolejne próby tego samego stanu. Kiedy to jest bezpieczne, a kiedy nie (zmiana briefu? inna rola? inny plik)? Zapisz jedną regułę, którą dodałbyś do silnika.
