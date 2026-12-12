// 1.18.2: My Claude session in the window: the page says plainly that messages aren't instant, every problem has its
// fix, it's in the sidebar, and its settings are only ever changed by the owner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { claudeSessionHtml } from '../src/app/claude-session.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const settings = { claudeBridge: { sessionUrl: 'https://claude.ai/code/session_01C9w5Mv3aJGdMghHF65QiUe', repo: 'Dragongamer9/hearth-logs' } };

test('the page: open the session, sign in, and the message drop says it is not instant', () => {
  const h = claudeSessionHtml({ drop: {} }, settings);
  assert.match(h, /data-a="cs-open"[^>]*>.*Open my Claude session/);
  assert.match(h, /data-a="cl-signin"/);
  assert.match(h, /data-a="cl-paste"/);
  assert.match(h, /Not instant:/);
  assert.match(h, /next time it runs/);
  assert.match(h, /Dragongamer9\/hearth-logs/);
  assert.match(h, /session_01C9w5Mv3aJGdMghHF65QiUe/);
  assert.match(h, /data-a="cs-send"/);
  assert.match(h, /No messages yet/);
});

test('threads: what he wrote is escaped, the session\'s answers are labelled, and a thread can be answered or closed', () => {
  const h = claudeSessionHtml({ drop: { items: [{ number: 7, title: '<b>x</b>', open: true, comments: 1, updated: null }] }, openThread: 7,
    thread: { number: 7, title: 'x', open: true, url: 'https://github.com/a/b/issues/7', messages: [{ who: 'you', text: '<script>1</script>' }, { who: 'claude', text: 'Done.' }], replies: 1 } }, settings);
  assert.doesNotMatch(h, /<script>|<b>x<\/b>/);
  assert.match(h, /Claude session/);
  assert.match(h, /data-a="cs-reply" data-v="7"/);
  assert.match(h, /data-a="cs-state" data-v="7" data-k="close"/);
  assert.match(h, /data-a="cs-github"/);
  const waiting = claudeSessionHtml({ drop: { items: [{ number: 7, title: 't', open: true, comments: 0 }] }, openThread: 7, thread: { number: 7, open: true, messages: [{ who: 'you', text: 'hi' }], replies: 0 } }, settings);
  assert.match(waiting, /No answer from the session yet/);
});

test('every problem has its fix button and Try again (no dead ends)', () => {
  for (const [fix, btn] of [['github', 'gh-login'], ['repo', 'cs-settings'], ['install-gh', 'cs-settings'], ['retry', 'cs-refresh']]) {
    const h = claudeSessionHtml({ drop: { err: { message: 'Something', fix } } }, settings);
    assert.match(h, new RegExp(`data-a="${btn}"`), fix);
    assert.match(h, /data-a="cs-refresh"[^>]*>Try again/, fix);
    assert.match(h, /role="alert"/);
  }
});

test('the window wires it up: sidebar place, actions, the paste-a-link box, and the preload calls', () => {
  const main = read('src/main.js');
  assert.match(main, /\['claude', 'chat', 'My Claude session', 'claude-session', \(\) => S\.view === 'claude'\]/);
  assert.match(main, /data-a="claude-session"/);
  for (const a of ['claude-session', 'cs-open', 'cl-signin', 'cl-paste', 'cs-send', 'cs-thread', 'cs-reply', 'cs-state', 'cs-refresh', 'cs-files', 'cs-edit-url', 'cs-edit-repo']) assert.match(main, new RegExp(`case '${a}':`), a);
  assert.match(main, /api\.onClaudeOtherWay\?\.\(\(\) => pasteSigninLink\(\)\)/);
  const pre = read('electron/preload.cjs');
  for (const ch of ['claude:openSession', 'claude:signin', 'claude:pasteLink', 'claude:otherWay', 'drop:list', 'drop:thread', 'drop:post', 'drop:reply', 'drop:setOpen']) assert.ok(pre.includes(`'${ch}'`), ch);
});

test('settings: the session page and repo are defaults until he changes them, and a bad one is refused, not saved', () => {
  const m = read('electron/main.cjs');
  assert.match(m, /claudeBridge: cleanClaudeBridge\(s\.claudeBridge\),/);
  assert.match(m, /sessionUrl: claudeSignin\.sessionUrl\(o\.sessionUrl\) \|\| claudeSignin\.DEFAULT_SESSION_URL, repo: claudeDropLib\.cleanRepo\(o\.repo\)/);
  const setter = m.slice(m.indexOf("if ('claudeBridge' in patch)"), m.indexOf("if ('webBridge' in patch)"));
  assert.match(setter, /if \(!u\) throw new Error/);
  assert.match(setter, /if \(!claudeDropLib\.validRepo\(c\.repo\)\) throw new Error/);
});
