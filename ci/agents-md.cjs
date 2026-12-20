#!/usr/bin/env node
// Makes AGENTS.md from CLAUDE.md, so ChatGPT (Codex) works by exactly the same rules as Claude (the owner, Dec 20,
// 2026: "get Hearth OS setup to were GPT can Control and do everything you can do as well"). Codex reads AGENTS.md,
// Claude reads CLAUDE.md; CLAUDE.md is the one source and test/agents-md.test.cjs fails when they differ.
//   node ci/agents-md.cjs           write AGENTS.md
//   node ci/agents-md.cjs --check   exit 1 when it differs
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HEAD = `<!-- Made from CLAUDE.md by ci/agents-md.cjs: change CLAUDE.md, then run node ci/agents-md.cjs. -->
# Rules for every AI working here (ChatGPT, Codex, Grok, Claude)

These are the owner's rules, the same for every AI. Where the text below says "Claude", it means you too. In
particular: commit only as \`Dragongamer9 <Dragongamer9@users.noreply.github.com>\` (set per command with
\`git -c user.name=Dragongamer9 -c user.email=Dragongamer9@users.noreply.github.com commit ...\`), with no AI author and
no Co-authored-by, Claude-Session, "Generated with" or other attribution lines; never pick a version number; never
handle secrets or sign in to accounts for the owner. The full text of CLAUDE.md follows.

---

`;

function wanted() {
  return HEAD + fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8');
}

function check() {
  const f = path.join(ROOT, 'AGENTS.md');
  return fs.existsSync(f) && fs.readFileSync(f, 'utf8') === wanted();
}

if (require.main === module) {
  if (process.argv.includes('--check')) process.exit(check() ? 0 : 1);
  fs.writeFileSync(path.join(ROOT, 'AGENTS.md'), wanted());
}

module.exports = { HEAD, wanted, check };
