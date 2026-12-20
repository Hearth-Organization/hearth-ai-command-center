// AGENTS.md is CLAUDE.md for ChatGPT, Codex and Grok, and can't drift from it; Codex gets what Claude Code gets
// (the owner, Dec 20, 2026: "get Hearth OS setup to were GPT can Control and do everything you can do as well").
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const am = require('../ci/agents-md.cjs');
const agents = require('../electron/agents.cjs');

test('AGENTS.md is CLAUDE.md word for word after its note', () => {
  const root = path.join(__dirname, '..');
  assert.equal(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), am.HEAD + fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), 'run node ci/agents-md.cjs');
  assert.ok(am.check());
  assert.match(am.HEAD, /Dragongamer9 <Dragongamer9@users\.noreply\.github\.com>/);
  assert.match(am.HEAD, /git -c user\.name=Dragongamer9 -c user\.email=Dragongamer9@users\.noreply\.github\.com commit/);
  assert.match(am.HEAD, /Co-authored-by/);
});

test('Codex reads CLAUDE.md where there is no AGENTS.md, and reaches the internet when Claude Code would', () => {
  for (const mode of ['read', 'standard', 'full']) {
    const a = agents.codexParity(mode);
    assert.deepEqual(a.slice(0, 2), ['-c', 'project_doc_fallback_filenames=["CLAUDE.md"]'], mode);
  }
  assert.ok(agents.codexParity('standard').includes('sandbox_workspace_write.network_access=true'));
  // a read-only turn stays read-only and offline; nothing here ever drops Codex's sandbox
  assert.ok(!agents.codexParity('read').some((x) => /network_access|danger/.test(x)));
  assert.ok(!agents.codexParity('standard').some((x) => /danger|sandbox_mode/.test(x)));
});
