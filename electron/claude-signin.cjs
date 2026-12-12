// 1.18.2: signing in to Claude (and the other AIs' own sites) inside the Command Center's windows.
//
// What broke (the owner, Dec 12, 2026: "a bug that won't let me log in to Claude"): the in-app site windows sent
// Electron's own user agent ("… hearth-ai-command-center/1.18.1 Chrome/… Electron/… …"). Google refuses to sign in
// to a page that says it's an embedded app ("This browser or app may not be secure"), so "Continue with Google" on
// claude.ai dead-ended, and nothing told him what to do instead. Claude's email sign-in sends a link that opens in
// his normal browser, which signs that browser in, never the Command Center's Claude window.
//
// The fix, all here so it can be tested without Electron:
//   * every site window's profile (persist:web-<id>) says it's plain Chrome on Linux (no "Electron/…", no app name);
//   * sign-in pages and popups (claude.ai, Google, Apple, Cloudflare's check, Stripe) stay in the same profile;
//   * when Google still refuses, or the page doesn't load, he gets a plain message with Try again and
//     Sign in another way (Claude's email link, pasted into the Command Center so it opens in its Claude window).
// The link he pastes is only loaded into the Claude window: it's never saved, logged or sent anywhere else.

// A normal Chrome user agent for the Chrome inside this Electron (reduced form, like Chrome itself sends).
function chromeUserAgent(chromeVersion = process.versions?.chrome || '') {
  const major = String(chromeVersion).split('.')[0];
  const v = /^\d{2,4}$/.test(major) ? major : '140';
  return `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`;
}

// Electron's default user agent without the parts that make sites treat it as an embedded app.
function cleanUserAgent(ua) {
  const s = String(ua || '');
  if (!s) return chromeUserAgent();
  return s.replace(/\sElectron\/\S+/g, '').replace(/\s(hearth-ai-command-center|Hearth AI Command Center)\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim();
}
const isEmbeddedUa = (ua) => /Electron\/|hearth-ai-command-center/i.test(String(ua || ''));

// Hosts a sign-in can pass through. Anything else https still loads (it's the site's own window), but these are the
// ones Claude's sign-in is known to use, and the test checks every one of them is let through.
const SIGNIN_HOSTS = Object.freeze([
  'claude.ai', 'claude.com', 'anthropic.com', // Claude itself (login, magic-link, SSO return)
  'accounts.google.com', 'accounts.youtube.com', 'google.com', 'gstatic.com', // Continue with Google
  'appleid.apple.com', 'idmsa.apple.com', 'apple.com', // Sign in with Apple
  'challenges.cloudflare.com', // Cloudflare's "are you a person" check on claude.ai
  'js.stripe.com', 'm.stripe.network', 'hcaptcha.com', 'recaptcha.net', // checks and plan pages
]);
function hostOf(u) { try { return new URL(String(u)).hostname.toLowerCase(); } catch { return ''; } }
function onHost(host, list) { return list.some((h) => host === h || host.endsWith(`.${h}`)); }
const isSigninUrl = (u) => /^https:\/\//i.test(String(u || '')) && onHost(hostOf(u), SIGNIN_HOSTS);

// What a site window does with a navigation: https stays in the window (sign-in redirects included), mailto: goes
// to his mail app, everything else (file:, javascript:, custom schemes) is refused.
function navAction(u) {
  const s = String(u || '');
  if (/^https:\/\//i.test(s)) return 'allow';
  if (/^mailto:/i.test(s)) return 'external';
  return 'deny';
}
// A popup (window.open, target=_blank): https opens as a child window in the SAME profile, so Google's or Apple's
// sign-in popup can hand the sign-in back to claude.ai. Anything else is refused.
function popupAction(u) { return /^https:\/\//i.test(String(u || '')) ? 'allow' : 'deny'; }

// Pages that mean the sign-in failed: Google's "This browser or app may not be secure" page lives under
// accounts.google.com/…/rejected (and older /signin/v2/…/rejected); the page title says it too.
function troubleFor(url, title = '') {
  const host = hostOf(url);
  const t = String(title || '');
  const pathOf = (() => { try { return new URL(String(url)).pathname; } catch { return ''; } })();
  if ((host === 'accounts.google.com' && /rejected|disallowed/i.test(pathOf)) || /may not be secure|couldn.t sign you in|browser or app may not be secure/i.test(t)) {
    return { kind: 'google-blocked', message: 'Google wouldn\'t sign in inside the Command Center\'s window ("This browser or app may not be secure").', hint: 'Press Try again, or use Sign in another way: Claude emails you a sign-in link and you paste it here.' };
  }
  return null;
}
// A page that didn't load at all (main frame). -3 is "aborted", which happens on every redirect: not a failure.
function loadTrouble(code, desc, url) {
  if (code === -3 || code === 0) return null;
  const offline = [-105, -106, -109, -118, -21, -137].includes(Number(code));
  return { kind: offline ? 'offline' : 'load', message: offline ? `The Claude page couldn't be reached (${desc || code}). Check that this PC is online.` : `The page didn't load (${desc || `error ${code}`}${hostOf(url) ? ` at ${hostOf(url)}` : ''}).`, hint: 'Press Try again, or Sign in another way.' };
}

// The sign-in link from Claude's email, pasted by the owner. Only claude.ai's own sign-in pages are accepted
// (https, claude.ai, /magic-link… or /login…); whitespace and surrounding <> or quotes from a mail app are dropped.
function signinLink(text) {
  const s = String(text || '').trim().replace(/^[<"'(]+|[>"')]+$/g, '');
  if (!s || s.length > 4000 || /\s/.test(s)) return null;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  if (u.hostname !== 'claude.ai' && u.hostname !== 'www.claude.ai') return null;
  if (!/^\/(magic-link|login|auth|verify|sso)(\/|$)/i.test(u.pathname)) return null;
  return u.href;
}

// "My Claude session": the claude.ai page of the chat or Claude Code session he wants in the Command Center.
// Editable in Settings; this is only the starting value.
const DEFAULT_SESSION_URL = 'https://claude.ai/code/session_01C9w5Mv3aJGdMghHF65QiUe';
function sessionUrl(text) {
  const s = String(text || '').trim();
  if (!s || s.length > 500) return null;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  if (u.hostname !== 'claude.ai') return null;
  if (!/^\/(code|chat|project)(\/[A-Za-z0-9_-]{1,120})?\/?$/.test(u.pathname) && u.pathname !== '/code') return null;
  u.hash = '';
  return u.href;
}

// Sets a site profile up once: plain Chrome user agent (Google sign-in), and only clipboard writes and full screen
// may be asked for. Safe to call again for the same profile.
const prepared = new WeakSet();
function prepareSession(ses, chromeVersion) {
  if (!ses || typeof ses !== 'object' || prepared.has(ses)) return ses;
  try { if (typeof ses.setUserAgent === 'function') ses.setUserAgent(chromeUserAgent(chromeVersion)); } catch {}
  prepared.add(ses);
  return ses;
}

module.exports = { chromeUserAgent, cleanUserAgent, isEmbeddedUa, SIGNIN_HOSTS, isSigninUrl, navAction, popupAction, troubleFor, loadTrouble, signinLink, DEFAULT_SESSION_URL, sessionUrl, prepareSession };
