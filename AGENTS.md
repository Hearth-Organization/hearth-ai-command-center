<!-- Made from CLAUDE.md by ci/agents-md.cjs: change CLAUDE.md, then run node ci/agents-md.cjs. -->
# Rules for every AI working here (ChatGPT, Codex, Grok, Claude)

These are the owner's rules, the same for every AI. Where the text below says "Claude", it means you too. In
particular: commit only as `Dragongamer9 <Dragongamer9@users.noreply.github.com>` (set per command with
`git -c user.name=Dragongamer9 -c user.email=Dragongamer9@users.noreply.github.com commit ...`), with no AI author and
no Co-authored-by, Claude-Session, "Generated with" or other attribution lines; never pick a version number; never
handle secrets or sign in to accounts for the owner. The full text of CLAUDE.md follows.

---

# Hearth AI Command Center

## RED FLAGS (the owner's rules; never break them)

- **In-app updates must always work, for AppImage and .deb installs.** Never break or bypass `electron/updater.cjs` (AppImage, electron-updater) or `electron/updater-deb.cjs` (.deb: SHA256SUMS check, pkexec install with an argument array). `release.yml` must keep uploading the AppImage, the .deb, `latest-linux.yml` and `SHA256SUMS.txt`. Guarded by `test/redflag-updates.test.cjs`.
- **The owner picks every version number.** Never pick, bump or apply one; ask first.
- **Commits only as the owner** (Dragongamer9): no AI author, no Co-authored-by, Claude-Session or "Generated with" lines.
- **Settings never change by themselves.** Only the owner changes them.

Also: no merges to main, tags or releases without the owner's approval. Tests run in CI (`node --test test/*.test.*`).

Every AI works by these rules: `AGENTS.md` is this file for ChatGPT, Codex and Grok, made by `node ci/agents-md.cjs` (run it after changing this file; `test/agents-md.test.cjs` fails when they differ).
