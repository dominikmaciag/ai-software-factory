// PreToolUse (Edit|Write|MultiEdit): VERSION i CHANGELOG.md zmienia sie tylko w osobnym zadaniu wydania.
// Exit 2 = blokada z powodem na stderr; exit 0 = przepusc. Exit 1 oznaczalby blad hooka i NIE blokuje.
import { readFileSync } from 'node:fs';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const sciezka = String(wejscie.tool_input?.file_path ?? '').replace(/\\/g, '/');
const chronione = /(^|\/)(VERSION|CHANGELOG\.md)$/;
if (chronione.test(sciezka) && process.env.ASF_RELEASE !== '1') {
  console.error(`Straznik wersji: ${sciezka.split('/').pop()} zmienia sie tylko w zadaniu wydania (ASF_RELEASE=1).`);
  process.exit(2);
}
process.exit(0);
