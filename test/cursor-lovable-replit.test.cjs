// Cursor (CLI teammate), Lovable and Replit (web sign-in bridge only).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const agents = require('../electron/agents.cjs');
const installer = require('../electron/installer.cjs');
const webBridge = require('../electron/web-bridge.cjs');
const web = require('../electron/webapps.cjs');
const { validateProvider } = require('../electron/validate.cjs');
const teamCheck = require('../electron/team-check.cjs');

const FAKE = path.join(__dirname, 'fixtures', 'cursor-agent');
fs.chmodSync(FAKE, 0o755);

test('Cursor runs headless: print mode, JSON, trusted workspace, ask mode when only answering', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hearth-cursor-'));
  const r = await agents.runAgent({ agent: 'cursor', prompt: 'hello team', cwd: dir, bin: FAKE });
  assert.equal(r.ok, true);
  assert.equal(r.via, 'Cursor CLI');
  assert.equal(r.sessionId, 'cursor-chat-0001');
  assert.match(r.text, /-p --output-format json --trust --workspace /);
  assert.match(r.text, /--mode ask/);
  assert.doesNotMatch(r.text, /--force/, 'read mode never forces edits or commands');
  assert.match(r.text, /hello team$/, 'the prompt is the last argument');
});

test('Cursor with Run & build gets --force; resume ids pass through only when safe', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hearth-cursor-'));
  let r = await agents.runAgent({ agent: 'cursor', prompt: 'build it', cwd: dir, mode: 'standard', bin: FAKE, resumeId: 'chat-abc-123' });
  assert.match(r.text, /--force/);
  assert.doesNotMatch(r.text, /--mode ask/);
  assert.match(r.text, /--resume chat-abc-123/);
  assert.equal(r.sessionId, 'chat-abc-123');
  r = await agents.runAgent({ agent: 'cursor', prompt: 'x', cwd: dir, bin: FAKE, resumeId: '--force; rm' });
  assert.doesNotMatch(r.text, /--resume/);
});

test('Cursor: a sign-in error is reported as not signed in', async () => {
  process.env.FAKE_CURSOR_FAIL = '1';
  try {
    const r = await agents.runAgent({ agent: 'cursor', prompt: 'x', cwd: os.tmpdir(), bin: FAKE });
    assert.equal(r.ok, false);
    assert.equal(r.error.kind, 'auth');
  } finally {
    delete process.env.FAKE_CURSOR_FAIL;
  }
});

test('Cursor status reads `cursor-agent status`; sign-in and sign-out use its own commands', async () => {
  assert.equal((await agents.status('cursor', FAKE)).signedIn, false);
  process.env.FAKE_CURSOR_SIGNED_IN = '1';
  try { assert.equal((await agents.status('cursor', FAKE)).signedIn, true); } finally { delete process.env.FAKE_CURSOR_SIGNED_IN; }
  assert.equal((await agents.logout('cursor', FAKE)).ok, true);
  assert.equal(agents.BIN.cursor, 'cursor-agent');
  assert.ok(agents.CLI_AGENTS.includes('cursor'));
});

test('parseCursor reads the result object and flags errors', () => {
  assert.deepStrictEqual(agents.parseCursor('log line\n{"type":"result","subtype":"success","is_error":false,"result":"done","session_id":"s1"}'), { text: 'done', sessionId: 's1', isError: false });
  assert.equal(agents.parseCursor('{"type":"result","subtype":"error","is_error":false,"result":"","session_id":"s1"}').isError, true);
});

test('One-click install of Cursor uses Cursor\'s official installer, in the visible terminal', async () => {
  assert.equal(installer.CURSOR_INSTALLER, 'https://cursor.com/install');
  assert.ok(installer.canInstall('cursor'));
  const plan = await installer.prepare({ agents: ['cursor', 'ollama'], dirs: [], versionOf: async () => '' });
  assert.equal(plan.ok, true);
  assert.deepStrictEqual(plan.agents, ['cursor', 'ollama'], 'Ollama (password) stays last');
  assert.ok(plan.args.includes('cursor'));
  assert.match(installer.SCRIPT, /CURSOR_URL='https:\/\/cursor\.com\/install'/);
  assert.match(installer.SCRIPT, /\n    cursor\)\n/);
});

test('Lovable and Replit: web sign-in bridge only, off until the owner turns them on', () => {
  assert.deepStrictEqual(webBridge.cleanBridge({}).lovable, false);
  assert.deepStrictEqual(webBridge.cleanBridge({}).replit, false);
  assert.equal(webBridge.cleanBridge({ lovable: true, replit: 'yes' }).lovable, true);
  assert.equal(webBridge.cleanBridge({ lovable: true, replit: 'yes' }).replit, false, 'only true counts');
  assert.equal(web.WEB.lovable, 'https://lovable.dev/');
  assert.equal(web.WEB.replit, 'https://replit.com/');
  for (const id of ['cursor', 'lovable', 'replit']) assert.equal(validateProvider(id), id);
});

test('Lovable and Replit have no program on this PC; status says so without looking for one', async () => {
  assert.equal(agents.findBinary('lovable'), null);
  const s = await agents.status('replit');
  assert.equal(s.installed, false);
  assert.equal(s.webOnly, true);
});

test('Permissions table: Cursor is a CLI teammate; Lovable and Replit show the web sign-in', () => {
  assert.ok(teamCheck.CLI.includes('cursor'));
  const c = teamCheck.capabilities({ id: 'cursor', cli: { installed: true, tool: 'cursor-agent', version: '1.0' } });
  assert.match(c.commands, /--force/);
  const l = teamCheck.capabilities({ id: 'lovable', method: 'api', apiReady: true });
  assert.equal(l.connection, 'Web sign-in');
  assert.equal(l.files, 'No (text only)');
});
