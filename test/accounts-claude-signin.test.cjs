const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

test('Accounts opens Claude sign-in and offers a working retry and email fallback', async () => {
  const source = readFileSync(join(__dirname, '../src/main.js'), 'utf8');
  const accounts = source.slice(source.indexOf('function accountsClaude()'), source.indexOf('function settingsClaude()'));
  const action = source.slice(source.indexOf("    case 'cl-signin':"), source.indexOf("    case 'cl-paste':"));
  const calls = [];
  const results = [{ ok: false }, { ok: true }];
  const state = {};
  const messages = [];
  const context = vm.createContext({
    S: state,
    toast: (message) => messages.push(message),
    AGENTS: { anthropic: true, openai: true },
    liveCoreOf: () => ({ rgb: '0,0,0' }),
    statusOf: () => ({ state: 'signin', label: 'not signed in' }),
    ready: () => false,
    aiName: (id) => id,
    esc: (s) => s,
    row: (...parts) => parts.join(' '),
    subBtn: () => '',
    render: () => vm.runInContext('accountsClaude()', context),
    call: async (name) => { calls.push(name); return results.shift(); },
  });
  const click = vm.runInContext(accounts + '\n(async (action, d) => { switch (action) {\n' + action + '\n} })', context);
  const initial = context.render();
  assert.match(initial, /data-a="cl-signin" data-v="accounts">Sign in/);
  assert.match(initial, /data-a="acct-goto" data-v="openai">Sign in/);
  const failed = await click('cl-signin', { v: 'accounts' });
  assert.match(failed, /role="alert">Couldn’t open Claude’s sign-in page/);
  assert.match(failed, /data-a="cl-signin" data-v="accounts">Try again/);
  assert.match(failed, /data-a="cl-paste">Paste a sign-in link/);
  const retried = await click('cl-signin', { v: 'accounts' });
  assert.doesNotMatch(retried, /Try again|role="alert"/);
  results.push({ ok: false, message: 'Window unavailable' });
  await click('cl-signin', {});
  assert.deepEqual(messages, ['Window unavailable']);
  assert.deepEqual(calls, ['claudeSignin', 'claudeSignin', 'claudeSignin']);
});

test('Claude sign-in IPC acknowledges an opened window and preserves failures', async () => {
  const source = readFileSync(join(__dirname, '../electron/main.cjs'), 'utf8');
  const handler = source.slice(source.indexOf("  handle('claude:signin'"), source.indexOf("  handle('claude:pasteLink'"));
  let signIn;
  let outcome;
  const url = 'https://claude.ai/login';
  vm.runInNewContext(handler, {
    handle: (name, callback) => {
      assert.equal(name, 'claude:signin');
      signIn = callback;
    },
    web: { SIGNIN: { anthropic: url } },
    openWeb: (provider, start) => {
      assert.equal(provider, 'anthropic');
      assert.equal(start, url);
      return outcome;
    },
  });
  assert.deepEqual({ ...await signIn() }, { ok: true });
  outcome = { ok: false, message: 'Window unavailable' };
  assert.equal(await signIn(), outcome);
  outcome = Promise.reject(new Error('Window could not open'));
  await assert.rejects(signIn(), /Window could not open/);
});
