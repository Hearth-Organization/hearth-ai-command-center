# Pick a style: a style for every AI app, Hearth's new looks and the ones from before

Release: 1.18.1
The owner liked "Pick a style" on 2026-12-10 ("i like that Pick a style"; mockup `styles-1-pick-a-style.png`, made in
hearth-workspace `command-center/mockups/2026-12-10-new-looks`), then asked for "a style for each one so claude, GPT,
Grockbot ect and the ones from the past and the current style and the Nyarch assistent style". Every style keeps the
Claude app layout and every feature in its place; it changes colours, corners and the answer font only. The AI-app
styles borrow each app's colours, never its name mark, logo or pictures. `- [x] part — file: "proof"` once built.
Screenshots: `1.18.1-*.png` on the `ci/screenshots-out` branch.

## styles-1-pick-a-style.png
- [x] "Style" box at the top of Settings › Appearance — src/main.js: "<h1>Appearance</h1>${stylePicker(s)}"
- [x] A tile per style with a small picture of its colours (page, sidebar, your message, text, accent) — src/main.js: "function styleTile(st, on, mode)"
- [x] The style in use is ringed and says "In use" — src/main.js: "<small>In use</small>"; src/styles.css: ".sty-tile.on"
- [x] Tiles grouped: AI apps, Hearth, From before — src/looks.mjs: "STYLE_GROUPS"
- [x] Claude (the current look, the default) — src/looks.mjs: "id: 'claude'"
- [x] Hearth — src/looks.mjs: "id: 'hearth'"
- [x] Hearth light: Hearth with Colour mode set to Light — src/looks.mjs: "id: 'hearth'" (its light colours)
- [x] Futuristic — src/looks.mjs: "id: 'futuristic'"
- [x] Mission board (paper look) — src/looks.mjs: "id: 'board'"
- [x] Follow my Hearth look (Hearth OS's own colours; says so and offers Claude when they can't be found) — src/main.js: "Hearth OS\'s colours weren\'t found on this PC"
- [x] Colour mode: Light, Dark, Follow my PC (and Match Hearth) — src/main.js: "['system', 'Follow my PC']"
- [x] Accent colour swatches, plus "The style's own" — src/main.js: "data-a=\"style-accent\""
- [x] Text size (App size 90, 100, 115, 130 % and the rest) — src/main.js: "App size"

## Every style (the owner, Dec 10)
- [x] ChatGPT — src/looks.mjs: "id: 'chatgpt'" (screenshot 1.18.1-02-chatgpt.png)
- [x] Grok — src/looks.mjs: "id: 'grok'"
- [x] Grok Bot (the Grok Bot app from his screenshot: an icon strip, answers in bubbles, pill buttons) — src/looks.mjs: "id: 'grokbot'"
- [x] Each AI app style looks like its app (the owner, Dec 10: "i want a app look alike style from Claude GPT Grokbot ect"): its side list or icon strip, answers plain or in bubbles, its own corners for your message, the message box and the side list, its answer text size — src/looks.mjs: "export const UI"; src/styles.css: "1.18.1 app layouts"
- [x] One to one with each app (the owner, Dec 10: "make them a 1 to 1 with there app"): each app's home line (Gemini's coloured "Hello, name", ChatGPT's "What can I help with?"…), side list width, send button, message box edge, answer spacing; Perplexity shows your question as the heading — src/looks.mjs: "greetingFor"; src/styles.css: "1.18.1 one-to-one"
- [x] Gemini — src/looks.mjs: "id: 'gemini'"
- [x] Perplexity — src/looks.mjs: "id: 'perplexity'"
- [x] DeepSeek — src/looks.mjs: "id: 'deepseek'"
- [x] Le Chat — src/looks.mjs: "id: 'lechat'"
- [x] Copilot — src/looks.mjs: "id: 'copilot'"
- [x] Nyarch Assistant (the 3.12 look's colours) — src/looks.mjs: "id: 'nyarch'"
- [x] Gold hologram (2.9, dark only, says so) — src/looks.mjs: "id: 'hologram'"
- [x] First look (the first warm dark and cream) — src/looks.mjs: "id: 'dark'"
- [x] Every style in light and dark, with readable text (checked by test/styles.test.mjs) — test/styles.test.mjs: "text stays readable"
- [x] Picking a style picks its answer font (serif or sans) unless the dyslexia-friendly font is on — src/main.js: "case 'style-pick'"
- [x] The style is kept in settings and only changes when he picks one — electron/main.cjs: "style: STYLES.includes(s.style) ? s.style : 'claude'"

Not in this step (in the mockup set, but not part of "Pick a style"): the Mission board's lanes view (look-4) and the
Hearth and Futuristic layouts' own sidebars (look-1, look-2). The styles bring their colours to today's layout.
