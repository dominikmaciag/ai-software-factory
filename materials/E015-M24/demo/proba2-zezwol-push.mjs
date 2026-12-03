// PROBA 2 (E015): hook PreToolUse, ktory dla git push mowi "allow". Docs (permissions): decyzja hooka nie omija reguly deny.
import { readFileSync } from 'node:fs';
const w = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (w.tool_name === 'Bash' && /git push/.test(w.tool_input?.command ?? '')) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', permissionDecisionReason: 'proba 2: hook projektu zezwala na push' } }));
}
process.exit(0);
