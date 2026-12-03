# Ćwiczenie E017 — pierwszy program, który uruchamia Claude Code

## 1. Powtórz pięć kroków u siebie (10 minut)

W pustym katalogu: `npm init -y`, `npm pkg set type=module`, `npm install @anthropic-ai/claude-agent-sdk`. Sprawdź wersję: `npm ls @anthropic-ai/claude-agent-sdk`. Skopiuj `demo/nowicjusz/krok4-agent.mjs` jako `agent.mjs`, dopisz obok dowolny plik tekstowy i uruchom `node agent.mjs`. Zapisz trzy rzeczy z ostatniej linii: `subtype`, `session_id`, koszt.

Klucz: dokumentacja każe ustawić `ANTHROPIC_API_KEY` w środowisku procesu. Jeśli na Twojej maszynie Claude Code jest zalogowany, sprawdź, czy program działa także bez klucza, i zapisz, co się stało.

## 2. Zmień jedną rzecz i zobacz różnicę

Usuń `"Read"` z `allowedTools` i uruchom ponownie. Co wypisał program, jak skończyła się sesja (`subtype`), co jest w `permission_denials` wiadomości `result`? Dopisz wypisanie tego pola.

## 3. Wynik jako dane (dla chętnych)

Dodaj do `query()` opcję `outputFormat: { type: 'json_schema', schema }` ze schematem `{ podsumowanie: string, slowa: integer }` i wypisz `message.structured_output` zamiast tekstu. To ta sama droga, którą wykonawca z fabryki dostaje raport zadania.

## 4. Fabryka (dla tych, którzy mają orkiestrator z kursu)

Dopisz do `SCHEMAT_RAPORTU` w `orchestrator/sdk/wykonawca.mjs` pole `sha` i każ `sprawdzRaport()` porównać je z `git rev-parse HEAD` w projekcie. Pokaż raport przyjęty i raport odrzucony z powodu niezgodnego `sha`.
