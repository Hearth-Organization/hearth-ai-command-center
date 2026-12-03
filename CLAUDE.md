# Hearth AI Command Center

## RED FLAGS (the owner's rules; never break them)

- **In-app updates must always work, for AppImage and .deb installs.** Never break or bypass `electron/updater.cjs` (AppImage, electron-updater) or `electron/updater-deb.cjs` (.deb: SHA256SUMS check, pkexec install with an argument array). `release.yml` must keep uploading the AppImage, the .deb, `latest-linux.yml` and `SHA256SUMS.txt`. Guarded by `test/redflag-updates.test.cjs`.
- **The owner picks every version number.** Never pick, bump or apply one; ask first.
- **Commits only as the owner** (Dragongamer9): no AI author, no Co-authored-by, Claude-Session or "Generated with" lines.
- **Settings never change by themselves.** Only the owner changes them.

Also: no merges to main, tags or releases without the owner's approval. Tests run in CI (`node --test test/*.test.*`).

## Quality red flags (the owner, Dec 3, 2026: "EVERYTHING must work and look nice"; the same as Hearth OS's 16-23)

- **Fits every screen at any scale**: nothing bigger than the screen or cut off at 100-200 %; text stays sharp.
- **Every control does something**; one that can't work right now looks disabled and says why.
- **Shows the real state, never a saved guess** (each agent's status, connected, updating).
- **Smooth and light**: one set of animation timings, Reduce motion followed, nothing busy at rest.
- **No dead ends**: every error in plain words with a button to fix it or try again; never a terminal.
- **Nothing missing makes it fail**: no network, an agent or Ithil unreachable, a broken file: it still opens, keeps
  his chats and settings, and says what's missing.
- **Every bug the owner finds gets a test** in the same fix.
