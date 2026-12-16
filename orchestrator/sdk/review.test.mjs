// node --test sdk/review.test.mjs   (E021): reguly decyzyjne review bez modelu
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { diffZmiany, wolno, statusUwagi, werdykt, rozstrzygnij, brief, sprawdzReview, DEF } from './review.mjs';

const kopia = path.join(os.tmpdir(), 'asf-kopia');
test('straznik: odczyt w kopii wolno, poza kopia i innymi narzedziami nie', () => {
  assert.equal(wolno('Read', { file_path: path.join(kopia, 'src', 'A.java') }, kopia), null);
  assert.equal(wolno('Read', { file_path: 'src/A.java' }, kopia), null);
  assert.equal(wolno('Grep', { pattern: '../x', path: undefined }, kopia), null);
  assert.equal(wolno('Glob', { pattern: '**/*.java' }, kopia), null);
  assert.match(wolno('Read', { file_path: path.join(kopia, '..', 'workflow', 'PLAT-8.json') }, kopia), /poza kopia/);
  assert.match(wolno('Read', { file_path: kopia + '-inna/x' }, kopia), /poza kopia/);
  assert.match(wolno('Glob', { pattern: '../**/*.json' }, kopia), /poza kopia/);
  assert.match(wolno('Bash', { command: 'cat x' }, kopia), /poza lista/);
  assert.match(wolno('mcp__orkiestrator__checkpoint_workflow', {}, kopia), /poza lista/);
});
test('status uwagi wynika z testu', () => {
  assert.equal(statusUwagi({ tests: 1, failures: 1, errors: 0, exit: 1 }), 'POTWIERDZONA');
  assert.equal(statusUwagi({ tests: 1, failures: 0, errors: 0, exit: 0 }), 'OBALONA');
  assert.equal(statusUwagi({ tests: 1, failures: 0, errors: 1, exit: 1 }), 'DO_CZLOWIEKA');
  assert.equal(statusUwagi({ tests: 0, failures: 0, errors: 0, exit: 1 }), 'DO_CZLOWIEKA');
});
test('werdykt bez glosowania: jedna potwierdzona wystarcza', () => {
  assert.equal(werdykt([]), 'OK');
  assert.equal(werdykt([{ status: 'OBALONA' }, { status: 'OBALONA' }, { status: 'POTWIERDZONA' }]), 'POPRAWKI');
  assert.equal(werdykt([{ status: 'OBALONA' }, { status: 'DO_CZLOWIEKA' }]), 'DO_CZLOWIEKA');
});
test('czlowiek rozstrzyga tylko to, czego nie rozstrzygnal test', () => {
  const w = () => ({ werdykt: 'DO_CZLOWIEKA', uwagi: [{ id: 'U1', status: 'DO_CZLOWIEKA' }, { id: 'U2', status: 'OBALONA' }] });
  assert.equal(rozstrzygnij(w(), { U1: 'odrzucona' }).werdykt, 'OK');
  assert.equal(rozstrzygnij(w(), { U1: 'przyjeta' }).werdykt, 'POPRAWKI');
  assert.throws(() => rozstrzygnij(w(), { U2: 'przyjeta' }), /rozstrzygnal ja test/);
});
test('brief nie ma miejsca na raport autora, definicja jest tylko do odczytu', () => {
  assert.doesNotMatch(brief({ tresc: 't', kryteria: ['k'], diff: 'd', pliki: ['p'] }), /raport|developer|self/i);
  assert.deepEqual(sprawdzReview(), []);
  assert.ok(sprawdzReview({ ...DEF, narzedzia: ['Read', 'Bash'] }).length);
});
test('projekt w podkatalogu repozytorium: sciezki zmiany sa wzgledem projektu', () => {
  const repo = mkdtempSync(path.join(os.tmpdir(), 'asf-mono-')); const proj = path.join(repo, 'projects', 'demo');
  const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8' });
  try {
    mkdirSync(proj, { recursive: true }); writeFileSync(path.join(proj, 'A.java'), 'a\n'); writeFileSync(path.join(repo, 'obok.txt'), 'x\n');
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 't');
    writeFileSync(path.join(proj, 'A.java'), 'b\n'); writeFileSync(path.join(repo, 'obok.txt'), 'y\n');
    const z = diffZmiany(proj); assert.deepEqual(z.pliki, ['A.java']); assert.match(z.diff, /--- a\/A\.java/); assert.doesNotMatch(z.diff, /obok/);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
