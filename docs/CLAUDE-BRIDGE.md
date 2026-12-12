# Claude sign-in and "My Claude session" (1.18.2)

## Signing in to Claude inside the Command Center

There are two Claude sign-ins, and they're separate:

| Where | What it's for | How |
|---|---|---|
| **Claude Code** (Settings › Accounts › Claude › Sign in) | Claude working in your chats and tasks | `claude auth login` in a terminal; its own browser sign-in |
| **Claude's site** (Settings › Accounts › Claude › Sign in on Claude's site, or My Claude session › Sign in to Claude) | Opening claude.ai inside the Command Center: your Claude session, old chats | claude.ai in the Command Center's own Claude window (profile `persist:web-anthropic`) |

### What broke (Dec 12, 2026)

The Command Center's site windows told every site they were an Electron app (`… hearth-ai-command-center/1.18.1 … Electron/…`).
Google refuses to sign in to embedded apps ("This browser or app may not be secure"), so **Continue with Google** on
claude.ai dead-ended, with nothing saying what to do. Claude's **email** sign-in sends a link that opens in your
normal browser, which signs *that browser* in, never the Command Center's window.

### What 1.18.2 does (`electron/claude-signin.cjs`, `electron/webapps.cjs`)

- Every site window (and the web sign-in bridge, which shares the same profiles) now says it's plain Chrome on Linux:
  no "Electron", no app name.
- Sign-in pages and popups stay in the same profile: claude.ai, Google (accounts.google.com), Apple
  (appleid.apple.com), Cloudflare's check (challenges.cloudflare.com), Stripe. Popups the page opens get the same rules.
  `test/claude-signin.test.cjs` checks each step of Claude's sign-in is let through.
- If Google still refuses, or the page doesn't load, a message says what happened, with **Try again** and
  **Sign in another way**.
- **Sign in another way / Paste a sign-in link**: on Claude's page choose "Continue with email"; in Claude's email,
  right-click the sign-in button, Copy link, and paste it into the Command Center's box. It opens in the Claude
  window, signed in. Only `https://claude.ai/…` sign-in links are accepted; the link is never saved or logged.
- Also fixed: exporting a chat as PDF used to switch the network off for the app's default profile until a restart.

## My Claude session (the bridge to "this chat")

The Claude chat that runs your projects (a Claude Code session on claude.ai) can't be called by another app, and it
isn't running all the time. So the bridge has two honest parts. Sidebar › **My Claude session**:

1. **Open my Claude session** opens its claude.ai page in the Command Center's Claude window, signed in as you, so you
   can talk to it from here. The address is in Settings › Accounts › Claude (Change); it starts as
   `https://claude.ai/code/session_01C9w5Mv3aJGdMghHF65QiUe`. Only claude.ai `/code/…`, `/chat/…` or `/project/…`
   pages are accepted.
2. **Messages for the session** (`electron/claude-drop.cjs`): a mailbox in your private repo, `Dragongamer9/hearth-logs`
   by default (Settings can change it). Each message is a GitHub issue labelled **to-claude**, posted with your own
   GitHub CLI sign-in (`gh`). Files (up to 5, 10 MB each) are saved next to it in the repo under
   `to-claude/<date>/` and linked from the issue. Anything that looks like a key or token is blanked out first.
   **It isn't instant**: the session reads open to-claude issues the next time it runs and answers with a comment.
   **Check for answers** shows them. **Mark done** closes the issue (the session stops looking at it); **Reopen**
   brings it back.

Problems say what's wrong and how to fix it: gh not installed (Open Settings), GitHub not signed in
(Sign in to GitHub), repo not found (Change the repo), offline (Try again).

### For the Claude session (how to read and answer)

At the start of a run:

```sh
gh api 'repos/Dragongamer9/hearth-logs/issues?labels=to-claude&state=open&per_page=50'
gh api repos/Dragongamer9/hearth-logs/issues/<n>/comments
```

Posts from the Command Center start with `<!-- hearth-cc:from-owner -->`. Answer with a comment that starts with
`<!-- claude-session -->` so the Command Center shows it as the session's answer (anything else shows as "On GitHub"):

```sh
gh api -X POST repos/Dragongamer9/hearth-logs/issues/<n>/comments -f body=$'<!-- claude-session -->\nYour answer'
```

Leave closing to the owner (Mark done), unless he asks.
