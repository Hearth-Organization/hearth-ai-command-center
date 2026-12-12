// 1.18.2: signing in to Claude inside the Command Center (the owner, Dec 12, 2026: "a bug that won't let me log in to
// Claude"). The site windows told Google they were Electron, so Google refused ("This browser or app may not be
// secure") and the sign-in dead-ended. These pin the user agent, the sign-in pages and popups that must be let
// through, the refusal being caught and explained, and the email-link way in.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const signin = require('../electron/claude-signin.cjs');
const web = require('../electron/webapps.cjs');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the site windows say they are plain Chrome on Linux: no Electron, no app name', () => {
  const ua = signin.chromeUserAgent('140.0.7339.80');
  assert.equal(ua, 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36');
  assert.doesNotMatch(ua, /Electron|hearth/i);
  assert.match(signin.chromeUserAgent('nonsense'), /Chrome\/\d+\.0\.0\.0 Safari/);
  const electronUa = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) hearth-ai-command-center/1.18.1 Chrome/140.0.7339.80 Electron/38.1.0 Safari/537.36';
  assert.equal(signin.isEmbeddedUa(electronUa), true);
  assert.equal(signin.isEmbeddedUa(signin.cleanUserAgent(electronUa)), false);
  assert.equal(signin.isEmbeddedUa(ua), false);
});

test('every step of Claude\'s sign-in stays in the window: claude.ai, Google, Apple, Cloudflare\'s check, Stripe', () => {
  const flows = [
    'https://claude.ai/login?returnTo=%2Fnew',
    'https://claude.ai/login?selectAccount=true&returnTo=%2Fcode%2Fsession_01C9w5Mv3aJGdMghHF65QiUe',
    'https://claude.ai/magic-link#2f6c1a:ZXhhbXBsZQ==',
    'https://claude.ai/api/auth/google/callback?code=x&state=y',
    'https://accounts.google.com/o/oauth2/v2/auth?client_id=x&redirect_uri=https%3A%2F%2Fclaude.ai%2F',
    'https://accounts.google.com/v3/signin/identifier?continue=x',
    'https://accounts.google.com/signin/oauth/consent?authuser=0',
    'https://accounts.youtube.com/accounts/SetSID',
    'https://appleid.apple.com/auth/authorize?client_id=ai.claude',
    'https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/b/turnstile/if/ov2/av0/rcv/x',
    'https://js.stripe.com/v3/',
    'https://www.anthropic.com/legal/consumer-terms',
  ];
  for (const u of flows) {
    assert.equal(signin.navAction(u), 'allow', u);
    assert.equal(signin.popupAction(u), 'allow', u);
    assert.equal(signin.isSigninUrl(u), true, u);
  }
  for (const u of ['javascript:alert(1)', 'file:///etc/passwd', 'hearth-preview://x', 'http://claude.ai/login', 'data:text/html,hi', 'chrome://settings']) {
    assert.equal(signin.navAction(u), 'deny', u);
    assert.equal(signin.popupAction(u), 'deny', u);
  }
  assert.equal(signin.navAction('mailto:support@anthropic.com'), 'external');
  assert.equal(signin.isSigninUrl('https://claude.ai.evil.example/login'), false);
});

test('Google\'s refusal and a page that won\'t load are caught and explained, never a dead end', () => {
  for (const u of ['https://accounts.google.com/v3/signin/rejected?continue=x', 'https://accounts.google.com/signin/v2/deniedsigninrejected', 'https://accounts.google.com/signin/rejected']) {
    const t = signin.troubleFor(u, '');
    assert.ok(t, u);
    assert.equal(t.kind, 'google-blocked');
    assert.match(t.hint, /Try again/);
    assert.match(t.hint, /Sign in another way/);
  }
  assert.equal(signin.troubleFor('https://accounts.google.com/v3/signin/identifier', 'Sign in - Google Accounts'), null);
  assert.equal(signin.troubleFor('https://accounts.google.com/x', 'Couldn\'t sign you in').kind, 'google-blocked');
  assert.equal(signin.troubleFor('https://claude.ai/new', 'Claude'), null);
  assert.equal(signin.loadTrouble(-3, 'ERR_ABORTED', 'https://claude.ai/login'), null, 'redirects abort the old load: not a failure');
  assert.equal(signin.loadTrouble(-106, 'ERR_INTERNET_DISCONNECTED', 'https://claude.ai/').kind, 'offline');
  assert.match(signin.loadTrouble(-202, 'ERR_CERT_AUTHORITY_INVALID', 'https://claude.ai/').message, /didn't load/);
});

test('the email sign-in link: only claude.ai\'s own sign-in pages are accepted', () => {
  assert.equal(signin.signinLink('https://claude.ai/magic-link#abc123:ZW1haWw='), 'https://claude.ai/magic-link#abc123:ZW1haWw=');
  assert.equal(signin.signinLink('  <https://claude.ai/magic-link#abc>  '), 'https://claude.ai/magic-link#abc');
  assert.ok(signin.signinLink('https://claude.ai/login?code=123'));
  for (const bad of ['', 'http://claude.ai/magic-link#a', 'https://evil.example/magic-link#a', 'https://claude.ai.evil.example/magic-link#a', 'https://claude.ai/new', 'https://claude.ai/magic-link #a', 'https://me:pw@claude.ai/magic-link#a', 'javascript:alert(1)']) {
    assert.equal(signin.signinLink(bad), null, bad);
  }
});

test('My Claude session: only claude.ai session or chat pages', () => {
  assert.equal(signin.sessionUrl(signin.DEFAULT_SESSION_URL), signin.DEFAULT_SESSION_URL);
  assert.equal(signin.sessionUrl('https://claude.ai/chat/0b4e2f9a-1c2d-4e5f-8a9b-0c1d2e3f4a5b'), 'https://claude.ai/chat/0b4e2f9a-1c2d-4e5f-8a9b-0c1d2e3f4a5b');
  assert.equal(signin.sessionUrl('https://claude.ai/code'), 'https://claude.ai/code');
  for (const bad of ['', 'https://evil.example/code/x', 'http://claude.ai/code/x', 'https://claude.ai/settings', 'https://claude.ai/code/x/../../settings', 'file:///x']) assert.equal(signin.sessionUrl(bad), null, bad);
});

// A fake Electron window: records handlers so the test can drive them.
function fakeElectron() {
  const made = [];
  const uaSet = [];
  class Win {
    constructor(o) {
      this.o = o; this.handlers = {}; this.loaded = []; this.destroyed = false;
      const self = this;
      const ses = fakeElectron.sessions[o?.webPreferences?.partition || 'default'] ||= { setUserAgent: (u) => uaSet.push([o?.webPreferences?.partition, u]), getUserAgent: () => 'x Electron/38', setPermissionRequestHandler: (f) => { ses.perm = f; } };
      this.webContents = { session: ses, on: (ev, f) => { (self.handlers[ev] ||= []).push(f); }, setWindowOpenHandler: (f) => { self.openHandler = f; }, getURL: () => self.loaded.at(-1) || '' };
      made.push(this);
    }
    emit(ev, ...a) { for (const f of this.handlers[ev] || []) f(...a); }
    loadURL(u) { this.loaded.push(u); return Promise.resolve(); }
    on() {} isDestroyed() { return this.destroyed; } focus() {} show() {}
  }
  return { Win, made, uaSet };
}
fakeElectron.sessions = {};

test('the Claude window: plain Chrome, sign-in popups in the same profile, sign-in redirects let through', () => {
  fakeElectron.sessions = {};
  const f = fakeElectron();
  const troubles = [];
  const opened = [];
  const openWeb = web.createWebWindows({ BrowserWindow: f.Win, shell: { openExternal: (u) => opened.push(u) }, onTrouble: (t) => troubles.push(t), chromeVersion: '140.0.1.2' });
  assert.deepEqual(openWeb('anthropic', 'https://claude.ai/login'), { ok: true });
  const w = f.made[0];
  assert.equal(w.o.webPreferences.partition, 'persist:web-anthropic');
  assert.equal(w.o.webPreferences.sandbox, true);
  assert.equal(w.o.webPreferences.preload, undefined, 'the page gets nothing from this app');
  assert.deepEqual(f.uaSet, [['persist:web-anthropic', signin.chromeUserAgent('140.0.1.2')]]);
  // Google's popup opens in the same profile; a script URL doesn't open at all.
  const pop = w.openHandler({ url: 'https://accounts.google.com/o/oauth2/v2/auth?x=1' });
  assert.equal(pop.action, 'allow');
  assert.equal(pop.overrideBrowserWindowOptions.webPreferences.partition, 'persist:web-anthropic');
  assert.equal(pop.overrideBrowserWindowOptions.webPreferences.sandbox, true);
  assert.equal(w.openHandler({ url: 'javascript:alert(1)' }).action, 'deny');
  // Sign-in redirects aren't stopped; other schemes are; mailto goes to his mail app.
  const nav = (u) => { let stopped = false; w.emit('will-navigate', { preventDefault: () => { stopped = true; } }, u); return stopped; };
  assert.equal(nav('https://claude.ai/login?returnTo=%2Fnew'), false);
  assert.equal(nav('https://accounts.google.com/v3/signin/identifier'), false);
  assert.equal(nav('https://appleid.apple.com/auth/authorize'), false);
  assert.equal(nav('file:///etc/passwd'), true);
  assert.equal(nav('mailto:a@b.c'), true);
  assert.deepEqual(opened, ['mailto:a@b.c']);
  // Google refusing is caught (once), with where to try again.
  w.emit('did-navigate', {}, 'https://accounts.google.com/v3/signin/rejected');
  w.emit('did-navigate', {}, 'https://accounts.google.com/v3/signin/rejected');
  assert.equal(troubles.length, 1);
  assert.equal(troubles[0].provider, 'anthropic');
  assert.equal(troubles[0].trouble.kind, 'google-blocked');
  assert.equal(troubles[0].signin, 'https://claude.ai/login');
  // A redirect's aborted load isn't a failure; a sub-frame failing isn't either.
  w.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://claude.ai/', true);
  w.emit('did-fail-load', {}, -106, 'ERR_INTERNET_DISCONNECTED', 'https://x.example/', false);
  assert.equal(troubles.length, 1);
  w.emit('did-fail-load', {}, -106, 'ERR_INTERNET_DISCONNECTED', 'https://claude.ai/', true);
  assert.equal(troubles.at(-1).trouble.kind, 'offline');
  // A popup it opened gets the same rules.
  const child = new f.Win({ webPreferences: { partition: 'persist:web-anthropic' } });
  w.emit('did-create-window', child);
  assert.equal(typeof child.openHandler, 'function');
  assert.equal(child.openHandler({ url: 'file:///x' }).action, 'deny');
  // Opening it again (his session page) reuses the same window.
  openWeb('anthropic', 'https://claude.ai/code/session_x');
  assert.equal(f.made.filter((x) => x.o.title).length, 1);
  assert.equal(w.loaded.at(-1), 'https://claude.ai/code/session_x');
});

test('the main process: the refusal message has Try again and Sign in another way; the pasted link only opens in the Claude window', () => {
  const main = read('electron/main.cjs');
  const t = main.slice(main.indexOf('async function webTrouble'), main.indexOf('function send(channel'));
  assert.match(t, /\['Try again', 'Sign in another way', 'Close'\]/);
  assert.match(t, /send\('claude:otherWay'/);
  assert.match(main, /onTrouble: webTrouble/);
  const paste = main.slice(main.indexOf("handle('claude:pasteLink'"), main.indexOf("handle('claude:pasteLink'") + 500);
  assert.match(paste, /claudeSignin\.signinLink\(text\)/);
  assert.match(paste, /openWeb\('anthropic', u\)/);
  assert.doesNotMatch(paste, /writeSettings|secrets\.|console\.|log\(/, 'the link is never kept or logged');
  // The bridge windows share the profile, so they get the same user agent.
  assert.match(read('electron/web-bridge.cjs'), /prepareSession\(win\.webContents\.session\)/);
});

test('exporting a chat as PDF no longer blocks the web in the app\'s default profile', () => {
  const p = read('electron/parity.cjs');
  const i = p.indexOf('const w = new BrowserWindow({ show: false, webPreferences: {');
  assert.ok(i > 0);
  assert.match(p.slice(i, i + 200), /partition: 'hearth-pdf-export'/);
});
