---
paths:
  - "scripts/**"
  - ".claude/hooks/**"
---

# Skrypty narzędziowe i hooki

Reguła ładowana dopiero wtedy, gdy Claude czyta lub edytuje pliki pasujące do `paths`.

- Tylko Node 20+, moduły ESM (`.mjs`), bez zależności npm. Wyjątek: `sdk/` (Agent SDK, ADR 0016) ma własny `package.json`.
- Każdy skrypt wywołany bez argumentów wypisuje krótką pomoc.
- Hook kończy się kodem 2 wyłącznie wtedy, gdy ma zablokować akcję; każdy inny błąd ma być obsłużony, bo exit 1 niczego nie blokuje.
- Po zmianie skryptu uruchom `node --check <plik>` i `node scripts/doctor.mjs`.
