const signin = require('./claude-signin.cjs');

// Providers' own official pages, opened in an in-app window (or your browser).
// Only these fixed URLs can be opened; the renderer passes a provider id, never
// a URL. Each provider gets its own persistent, sandboxed browser profile with no
// preload and no access to the app, so you sign in on their site with your own
// account and the app never sees, reads or stores the page, password or cookies.
const WEB = Object.freeze({
  anthropic: 'https://claude.ai/new',
  openai: 'https://chatgpt.com/',
  google: 'https://gemini.google.com/app',
  xai: 'https://grok.com/',
  mistral: 'https://chat.mistral.ai/chat',
  qwen: 'https://chat.qwen.ai/',
  perplexity: 'https://www.perplexity.ai/',
  deepseek: 'https://chat.deepseek.com/',
  copilot: 'https://copilot.microsoft.com/',
  meta: 'https://www.meta.ai/',
  freebuff: 'https://freebuff.com/',
  bolt: 'https://bolt.new/',
  firebase: 'https://studio.firebase.google.com/',
});

// Official account / key pages (opened in your browser for sign-in and API keys).
const SIGNIN = Object.freeze({
  anthropic: 'https://claude.ai/login',
  openai: 'https://chatgpt.com/auth/login',
  google: 'https://accounts.google.com/',
  xai: 'https://accounts.x.ai/',
  mistral: 'https://chat.mistral.ai/',
  qwen: 'https://chat.qwen.ai/auth',
  perplexity: 'https://www.perplexity.ai/account/api',
  deepseek: 'https://platform.deepseek.com/api_keys',
  copilot: 'https://copilot.microsoft.com/',
  meta: 'https://www.meta.ai/',
  freebuff: 'https://freebuff.com/',
});

// Official export pages (where you request your data download).
const EXPORT = Object.freeze({
  openai: 'https://chatgpt.com/#settings/DataControls',
  anthropic: 'https://claude.ai/settings/data-privacy-controls',
  google: 'https://takeout.google.com/',
  deepseek: 'https://chat.deepseek.com/',
  meta: 'https://accountscenter.meta.com/info_and_permissions/dyi/',
  copilot: 'https://account.microsoft.com/privacy',
});

const NAMES = { anthropic: 'Claude', openai: 'ChatGPT', google: 'Gemini', xai: 'Grok', mistral: 'Le Chat', qwen: 'Qwen Chat', perplexity: 'Perplexity', deepseek: 'DeepSeek', copilot: 'Copilot', meta: 'Meta AI', freebuff: 'FreeBuff', bolt: 'Bolt', firebase: 'Firebase Studio' };

// Conversation links built from validated ids only.
function conversationUrl(provider, id) {
  const s = String(id || '');
  if (provider === 'openai' && /^[A-Za-z0-9-]{8,64}$/.test(s)) return `https://chatgpt.com/c/${s}`;
  if (provider === 'anthropic' && /^[0-9a-f-]{36}$/i.test(s)) return `https://claude.ai/chat/${s}`;
  return WEB[provider] || null;
}

// 1.18.2: every site profile says it's plain Chrome (Google refused Electron's, so Claude's "Continue with Google"
// dead-ended), sign-in popups stay in the same profile, and a refused or failed sign-in tells him what to do
// (onTrouble: Try again / Sign in another way) instead of leaving a blank or refusing page. See claude-signin.cjs.
function createWebWindows({ BrowserWindow, shell, iconPath, onTrouble = null, chromeVersion = undefined }) {
  const open = new Map();
  const lastTrouble = new Map();
  // Tells the main process once per problem (not again for the same page within 15 seconds).
  function trouble(provider, win, t) {
    if (!t || typeof onTrouble !== 'function') return;
    const key = `${provider}:${t.kind}`;
    const at = lastTrouble.get(key) || 0;
    if (Date.now() - at < 15000) return;
    lastTrouble.set(key, Date.now());
    try { onTrouble({ provider, name: NAMES[provider] || provider, win, trouble: t, signin: SIGNIN[provider] || WEB[provider] }); } catch {}
  }
  // The same rules for the window and every sign-in popup it opens.
  function wire(provider, win) {
    const wc = win.webContents;
    signin.prepareSession(wc.session, chromeVersion);
    wc.setWindowOpenHandler(({ url: u }) => {
      if (signin.popupAction(u) !== 'allow') return { action: 'deny' };
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { partition: `persist:web-${provider}`, contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    });
    if (typeof wc.on !== 'function') return;
    wc.on('did-create-window', (child) => wire(provider, child));
    wc.on('will-navigate', (e, u) => { const a = signin.navAction(u); if (a !== 'allow') { e.preventDefault(); if (a === 'external') shell.openExternal(u); } });
    wc.on('did-navigate', (_e, u) => trouble(provider, win, signin.troubleFor(u, '')));
    wc.on('page-title-updated', (_e, title) => trouble(provider, win, signin.troubleFor(wc.getURL?.() || '', title)));
    wc.on('did-fail-load', (_e, code, desc, u, isMainFrame) => { if (isMainFrame) trouble(provider, win, signin.loadTrouble(code, desc, u)); });
  }
  function openWeb(provider, url = null) {
    const start = url || WEB[provider];
    if (!start || !/^https:\/\//.test(start)) throw new Error('Unknown provider.');
    const existing = open.get(provider);
    if (existing && !existing.isDestroyed()) {
      if (url) existing.loadURL(url);
      if (typeof existing.show === 'function') existing.show();
      existing.focus();
      return { ok: true };
    }
    const win = new BrowserWindow({
      width: 1180,
      height: 860,
      title: `${NAMES[provider] || provider} — official site`,
      icon: iconPath,
      autoHideMenuBar: true,
      backgroundColor: '#171a21',
      webPreferences: {
        partition: `persist:web-${provider}`,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        // No preload: the page gets nothing from this app.
      },
    });
    // Sign-in popups (Google, Microsoft, Apple…) stay in the same sandboxed profile.
    wire(provider, win);
    win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(['clipboard-sanitized-write', 'fullscreen'].includes(perm)));
    win.loadURL(start);
    win.on('closed', () => open.delete(provider));
    open.set(provider, win);
    return { ok: true };
  }
  return openWeb;
}

module.exports = { WEB, SIGNIN, EXPORT, NAMES, conversationUrl, createWebWindows };
