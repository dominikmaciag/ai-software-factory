// PreToolUse: blokuje edycje plikow w src/test/ (straznik zakresu).
// Exit 2 = blokada (stderr trafia do Claude jako powod), exit 0 = przepusc. Exit 1 = blad hooka, NIE blokuje.
import { readFileSync } from 'node:fs';

const surowe = readFileSync(0, 'utf8');

const wejscie = JSON.parse(surowe || '{}');
const sciezka = String(wejscie.tool_input?.file_path ?? '').replace(/\\/g, '/');
if (/(^|\/)src\/test\//.test(sciezka)) {
  console.error(`Straznik: pliki w src/test/ sa chronione (${sciezka}). Napraw kod w src/main/, nie test.`);
  process.exit(2);
}
process.exit(0);
