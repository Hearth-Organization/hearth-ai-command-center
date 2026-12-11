// 1.18.1 Styles (the owner, Dec 10: "make me a style for each one so claude, GPT, Grockbot ect and the ones from the
// past and the current style and the Nyarch assistent style"). Picked in Settings › Appearance › Style.
// Every style keeps the Claude app layout and every feature in its place; a style changes colours, corners and fonts
// only. The AI-app styles borrow each app's colours, never its name mark, logo or pictures. Pure and unit tested.

// Each mode: bg (page), side (sidebar), panel (cards, menus), line (borders), text, muted, accent, ink (text on the
// accent), bubble (your messages). light: null = the style is dark only.
const P = (bg, side, panel, line, text, muted, accent, ink, bubble) => ({ bg, side, panel, line, text, muted, accent, ink, bubble });

export const STYLES = [
  // ----- AI apps -----
  { id: 'claude', group: 'AI apps', name: 'Claude', note: 'Warm paper and clay, answers in a serif (now)', read: 'serif',
    dark: P('#262624', '#1f1e1d', '#30302e', '#3e3e38', '#e8e6dc', '#b0aea5', '#d97757', '#ffffff', '#393937'),
    light: P('#faf9f5', '#f5f4ee', '#ffffff', '#e5e2d8', '#3d3929', '#6b6758', '#c96442', '#ffffff', '#f0eee6') },
  { id: 'chatgpt', group: 'AI apps', ui: { side: 'full', answers: 'plain', you: 18, box: 28, nav: 10, size: 16, sideW: 260, send: 999, boxLine: 'none', greet: 'What can I help with?', greetFont: 'sans', greetSize: 28, line: 1.75 }, name: 'ChatGPT', note: 'Plain greys, black and white buttons', read: 'sans', r: 16,
    dark: P('#212121', '#171717', '#2f2f2f', '#383838', '#ececec', '#b4b4b4', '#f9f9f9', '#0d0d0d', '#303030'),
    light: P('#ffffff', '#f9f9f9', '#ffffff', '#e5e5e5', '#0d0d0d', '#5d5d5d', '#0d0d0d', '#ffffff', '#f4f4f4') },
  { id: 'grok', group: 'AI apps', ui: { side: 'full', answers: 'plain', you: 24, box: 24, nav: 999, size: 16, sideW: 256, send: 999, boxLine: 'line', greet: 'What do you want to know?', greetFont: 'sans', greetSize: 30, line: 1.7 }, name: 'Grok', note: 'Pure black, sharp white text', read: 'sans', r: 14,
    dark: P('#000000', '#0b0b0b', '#141414', '#262626', '#f5f5f5', '#a1a1a1', '#ffffff', '#000000', '#1c1c1c'),
    light: P('#fdfdfd', '#f4f4f4', '#ffffff', '#e2e2e2', '#0f0f0f', '#6b6b6b', '#0f0f0f', '#ffffff', '#efefef') },
  { id: 'grokbot', group: 'AI apps', ui: { side: 'rail', answers: 'bubble', you: 18, box: 20, nav: 12, size: 15.5, send: 999, boxLine: 'none', greet: 'How can I help you today?', greetFont: 'sans', greetSize: 26, line: 1.6 }, name: 'Grok Bot', note: 'The Grok Bot app: an icon strip, answers in bubbles', read: 'sans', r: 16,
    dark: P('#121212', '#0e0e0e', '#1f1f1f', '#2a2a2a', '#f1f1f1', '#a7a7a7', '#f5f5f5', '#121212', '#3b3b3b'),
    light: P('#fcfcfc', '#f4f4f3', '#ffffff', '#e6e6e4', '#050505', '#636363', '#050505', '#ffffff', '#f1f1f0') },
  { id: 'gemini', group: 'AI apps', ui: { side: 'full', answers: 'plain', you: 24, box: 32, nav: 999, size: 16, sideW: 272, send: 999, boxLine: 'none', greet: 'Hello, {name}', greetFont: 'sans', greetSize: 40, gradient: true, line: 1.75 }, name: 'Gemini', note: 'Soft charcoal and Google blue', read: 'sans', r: 18,
    dark: P('#131314', '#1e1f20', '#1e1f20', '#2d2f31', '#e3e3e3', '#a8abae', '#8ab4f8', '#131314', '#282a2c'),
    light: P('#ffffff', '#f0f4f9', '#ffffff', '#dde3ea', '#1f1f1f', '#5f6368', '#0b57d0', '#ffffff', '#e9eef6') },
  { id: 'perplexity', group: 'AI apps', ui: { side: 'rail', answers: 'plain', you: 12, box: 12, nav: 8, size: 16, send: 8, boxLine: 'line', you2: 'heading', greet: 'Where knowledge begins', greetFont: 'serif', greetSize: 34, line: 1.7 }, name: 'Perplexity', note: 'Off-black and teal', read: 'sans', r: 10,
    dark: P('#191a1a', '#202222', '#202222', '#2f3232', '#e8e8e6', '#a1a1a0', '#20b8cd', '#0d1a1c', '#262828'),
    light: P('#fcfcf9', '#f3f3ee', '#ffffff', '#e5e5df', '#13343b', '#64645f', '#20808d', '#ffffff', '#f3f3ee') },
  { id: 'deepseek', group: 'AI apps', ui: { side: 'full', answers: 'plain', you: 14, box: 24, nav: 10, size: 16, sideW: 260, send: 999, boxLine: 'none', greet: 'How can I help you today?', greetFont: 'sans', greetSize: 24, line: 1.75 }, name: 'DeepSeek', note: 'Cool grey and bright blue', read: 'sans', r: 14,
    dark: P('#292a2d', '#212327', '#2f3033', '#3d3f43', '#f8faff', '#a6a8ad', '#4d6bfe', '#ffffff', '#414158'),
    light: P('#ffffff', '#f9fbff', '#ffffff', '#e6e9f0', '#262626', '#6b7280', '#4d6bfe', '#ffffff', '#eff6ff') },
  { id: 'lechat', group: 'AI apps', ui: { side: 'full', answers: 'plain', you: 12, box: 16, nav: 8, size: 15.5, sideW: 256, send: 8, boxLine: 'line', greet: 'What can I help with, {name}?', greetFont: 'sans', greetSize: 30, line: 1.65 }, name: 'Le Chat', note: 'Mistral\'s warm cream and orange', read: 'sans', r: 8,
    dark: P('#1b1b1b', '#141414', '#242424', '#333333', '#f2efe8', '#a9a49a', '#fa500f', '#ffffff', '#2b2b2b'),
    light: P('#fff8ee', '#fbf1e1', '#ffffff', '#eadfcc', '#1e1a14', '#6f665a', '#e84a0c', '#ffffff', '#f7ecd9') },
  { id: 'copilot', group: 'AI apps', ui: { side: 'rail', answers: 'plain', you: 24, box: 32, nav: 999, size: 16, send: 999, boxLine: 'shadow', greet: 'Hey {name}, what\'s on your mind today?', greetFont: 'serif', greetSize: 34, line: 1.7 }, name: 'Copilot', note: 'Warm neutral and soft violet', read: 'sans', r: 18,
    dark: P('#1b1a19', '#252321', '#2a2826', '#3a3734', '#f3f1ee', '#b0aca6', '#9a8cff', '#14121f', '#302d2a'),
    light: P('#f7f5f2', '#efece7', '#ffffff', '#e2ded8', '#1f1d1a', '#67625c', '#5b5bd6', '#ffffff', '#ece8e2') },
  // ----- Hearth -----
  { id: 'hearth', group: 'Hearth', name: 'Hearth', note: 'Ember orange on dark wood', read: 'sans', r: 12,
    dark: P('#0f0b09', '#17110e', '#1c1512', '#3b2e26', '#f4ece3', '#a69484', '#ff8a3d', '#2a1206', '#261d18'),
    light: P('#fbf6ef', '#f4ecdf', '#ffffff', '#e8dccb', '#2b1d12', '#6f5d4c', '#d9621c', '#ffffff', '#f3e8d8') },
  { id: 'futuristic', group: 'Hearth', name: 'Futuristic', note: 'Deep navy glass and cyan glow', read: 'sans', r: 12,
    dark: P('#0a0f2c', '#0d1336', '#121a40', '#24306a', '#eaf2ff', '#9fb0e0', '#6fe8ff', '#031420', '#16204c'),
    light: P('#eef3ff', '#e3eafc', '#ffffff', '#c9d4f2', '#0b1638', '#4b5a86', '#0a8fb0', '#ffffff', '#dde6fb') },
  { id: 'board', group: 'Hearth', name: 'Mission board', note: 'Paper, ink and a red-orange marker', read: 'sans', r: 6,
    dark: P('#1b1b18', '#141412', '#24241f', '#3a3a33', '#f3f1ea', '#b3ae9f', '#ff5b2e', '#ffffff', '#2c2c26'),
    light: P('#f3f1ea', '#ebe8dd', '#fbfaf5', '#d6d2c4', '#1b1b18', '#6b675c', '#ff5b2e', '#ffffff', '#e8e4d6') },
  // ----- From before -----
  { id: 'nyarch', group: 'From before', name: 'Nyarch Assistant', note: 'The 3.12 GNOME look, blue and rounded', read: 'sans', r: 12,
    dark: P('#1e1e1e', '#222226', '#2e2e32', '#3a3a3e', '#f2f2f2', '#b6b6bb', '#3584e4', '#ffffff', '#2e2e32'),
    light: P('#fafafb', '#ebebed', '#ffffff', '#dededf', '#1e1e1e', '#5e5c64', '#3584e4', '#ffffff', '#ebebed') },
  { id: 'hologram', group: 'From before', name: 'Gold hologram', note: 'The 2.9 look: amber glow on black (dark only)', read: 'sans', r: 4,
    dark: P('#030201', '#020100', '#0c0702', '#2b1c08', '#ffe9c7', '#c9a372', '#ffb347', '#1a0f00', '#140c03'),
    light: null },
  { id: 'dark', group: 'From before', name: 'First look', note: 'The first warm dark and cream look', read: 'serif', r: 10,
    dark: P('#1d1a17', '#171512', '#26221e', '#36302a', '#e9e2d7', '#a69c8e', '#ec7552', '#1d1a17', '#221f1b'),
    light: P('#f8f5ef', '#f1ece3', '#fffdf9', '#e5ddd0', '#2d2822', '#71685c', '#c8492c', '#ffffff', '#efe9df') },
  { id: 'classic', group: 'From before', name: 'Follow my Hearth look', note: 'Your Hearth OS colours (Classic)', read: 'sans', follow: true,
    dark: P('#1d1a17', '#171512', '#26221e', '#36302a', '#e9e2d7', '#a69c8e', '#ec7552', '#1d1a17', '#221f1b'),
    light: P('#f8f5ef', '#f1ece3', '#fffdf9', '#e5ddd0', '#2d2822', '#71685c', '#c8492c', '#ffffff', '#efe9df') },
];

export const STYLE_IDS = STYLES.map((s) => s.id);
// The Claude app's own shapes; each AI app's style sets its own (the owner, Dec 10: "i want a app look alike style
// from Claude GPT Grokbot ect"). side: 'full' list or 'rail' (icons only, the chats under Chats); answers: 'plain'
// or 'bubble'.
export const UI = { side: 'full', answers: 'plain', you: 16, box: 20, nav: 8, size: 16.5, sideW: 288, send: 9, boxLine: 'line', you2: 'bubble', greet: '', greetFont: 'serif', greetSize: 38, gradient: false, line: 1.65 };
// The home page's line: the style's own words ({name}: his name), or Claude's "Good evening, name".
export const greetingFor = (id, name, fallback) => { const g = uiOf(id).greet; return g ? g.replace('{name}', name) : fallback; };
export const uiOf = (id) => ({ ...UI, ...(styleOf(id).ui || {}) });
export const STYLE_GROUPS = ['AI apps', 'Hearth', 'From before'];
// Accent: the style's own, or one of these (the same list the app always had).
export const ACCENTS = { teal: '#2190a4', green: '#3a944a', yellow: '#c88800', orange: '#ed5b00', red: '#e62d42', pink: '#d56199', purple: '#9141ac', slate: '#6f8396', blue: '#3584e4' };

export const styleOf = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
// The mode a style really shows: a dark-only style is always dark.
export const modeFor = (id, mode) => (styleOf(id).light ? (mode === 'light' ? 'light' : 'dark') : 'dark');

const HEX = /^#[0-9a-f]{6}$/i;
// The CSS for a style. Claude is the stylesheet's own look, so it needs none unless an accent is picked.
// Beats the Claude look's rules (0,3,0 and 0,4,0) on purpose: four :root is 0,4,0 and comes later in the page.
export function styleCss(id, mode, accent = 'style') {
  const st = styleOf(id);
  const m = modeFor(st.id, mode);
  const c = st[m];
  const dark = m === 'dark';
  const acc = ACCENTS[accent] || null;
  const d = [];
  if (st.id !== 'claude') {
    const mix = (a, b, p) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
    d.push(`--bg: ${c.bg}`, `--bg-2: ${c.side}`, `--panel: ${c.panel}`, `--panel-2: ${mix(c.panel, c.bg, 50)}`,
      `--line: ${c.line}`, `--line-2: ${mix(c.line, c.text, 85)}`, `--text: ${c.text}`,
      `--strong: ${mix(c.text, dark ? '#ffffff' : '#000000', 70)}`, `--muted: ${c.muted}`, `--faint: ${mix(c.muted, c.bg, 70)}`,
      `--accent: ${c.accent}`, `--accent-2: ${mix(c.accent, dark ? '#ffffff' : '#000000', 85)}`, `--accent-ink: ${c.ink}`,
      `--accent-soft: ${mix(c.accent, c.bg, 18)}`, `--btn: ${c.accent}`, `--you: ${mix(c.text, dark ? '#ffffff' : '#000000', 70)}`,
      `--side-on: ${mix(c.text, c.side, 9)}`, `--hover: ${mix(c.text, 'transparent', 5)}`,
      `--cl-bubble: ${c.bubble}`, `--cl-card: ${c.panel}`, `--cl-code: ${mix(c.bg, dark ? '#000000' : c.side, 75)}`,
      `color-scheme: ${m}`);
    if (Number.isFinite(st.r)) d.push(`--r: ${st.r}px`);
    // The app's own shapes (ui): your message's corners, the message box's, the side list's, the answer text size.
    const u = { ...UI, ...(st.ui || {}) };
    d.push(`--you-r: ${u.you}px`, `--box-r: ${u.box}px`, `--nav-r: ${u.nav}px`, `--read-size: ${u.size}px`, `--side-w: ${u.sideW}px`,
      `--send-r: ${u.send}px`, `--greet-size: ${u.greetSize}px`, `--greet-font: ${u.greetFont === 'serif' ? 'var(--serif)' : 'var(--font)'}`, `--read-line: ${u.line}`,
      `--box-border: ${u.boxLine === 'line' ? 'var(--line-2)' : 'transparent'}`,
      `--box-shadow: ${u.boxLine === 'shadow' ? '0 8px 30px rgba(0, 0, 0, .18)' : u.boxLine === 'none' ? '0 2px 10px rgba(0, 0, 0, .10)' : 'none'}`);
  }
  if (acc) {
    const base = dark ? '#ffffff' : '#000000';
    d.push(`--accent: ${acc}`, `--btn: ${acc}`, `--accent-2: color-mix(in srgb, ${acc} 85%, ${base})`, '--accent-ink: #ffffff',
      `--accent-soft: color-mix(in srgb, ${acc} 18%, ${c.bg})`);
  }
  if (!d.length) return '';
  for (const v of Object.values(c)) if (!HEX.test(v)) return '';
  return `:root:root:root:root { ${d.join('; ')}; }`;
}
