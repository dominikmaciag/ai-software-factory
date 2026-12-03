// InstructionsLoaded (E014, ADR 0013): dziennik zaladowanych instrukcji. Kazdy plik CLAUDE.md albo regula z .claude/rules,
// ktory wchodzi do kontekstu sesji, zostawia linie w dzienniku audytu: plik, zakres, powod, czyj to plik wzgledem projektu sesji.
// Docs (hooks): wejscie ma file_path, memory_type (User | Project | Local | Managed), load_reason (session_start | nested_traversal |
// path_glob_match | include | compact), opcjonalnie trigger_file_path i globs. Hook NIE moze zablokowac ladowania: tylko obserwuje.
// Exit zawsze 0. Bez launchera (brak ASF_RUNTIME) niczego nie zapisuje.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { czyjPlik, norm } from './izolacja.mjs';

const wejscie = JSON.parse(readFileSync(0, 'utf8') || '{}');
const runtime = process.env.ASF_RUNTIME;
if (!runtime || !wejscie.file_path) process.exit(0);
const projektDir = wejscie.cwd ?? process.cwd();
const wpis = {
  czas: new Date().toISOString(),
  zdarzenie: 'InstructionsLoaded',
  hook: 'zaladowane-instrukcje',
  agent_type: wejscie.agent_type || 'glowny',
  agent_id: wejscie.agent_id ?? null,
  plik: norm(wejscie.file_path),
  zakres: wejscie.memory_type ?? null,
  powod: wejscie.load_reason ?? null,
  czyj: czyjPlik(wejscie.file_path, projektDir, wejscie.memory_type),
};
if (wejscie.trigger_file_path) wpis.wyzwalacz = norm(wejscie.trigger_file_path);
if (wejscie.globs) wpis.wzorce = wejscie.globs;
try {
  const dir = path.join(runtime, 'audyt'); mkdirSync(dir, { recursive: true });
  appendFileSync(path.join(dir, `${wejscie.session_id ?? 'brak-sesji'}.jsonl`), JSON.stringify(wpis) + '\n');
} catch {}
process.exit(0);
