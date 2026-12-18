# Marquee

A [Paseo](https://paseo.sh) plugin that puts a short brief on every agent tab: a title, what was asked, what happened so far, and where the session was left off. The tab label follows the title, so tabs are easier to tell apart.

![The Marquee pill above the message box, with the brief open](assets/marquee.png)

## What you get

A pill above the message box shows the title and stays in view while you scroll. Press it to open the brief. On a phone, the brief opens as a bottom sheet.

- **Title**: a short, specific name. Marquee renames the tab to match. It writes the title on the first update and reconsiders it every sixth turn.
- **Asked**: what the session was started to do.
- **Happened**: what was done or discussed.
- **Left off**: where the session stands: the current objective, status, or open question.

Asked, Happened, and Left off are one or two sentences each. Marquee updates them after every finished turn. Paseo shortens pill labels to about 20 characters, so the pill shows the start of the title. A session with no brief yet shows a "Marquee" pill with a Generate button.

When you edit the title (pencil button, `/marquee title <text>`, or a rename of the tab in Paseo), Marquee keeps your title forever and shows a lock. The refresh button writes a new title and removes the lock.

> **Placement.** Paseo (checked through 0.21.6) has no plugin slot at the top of an agent tab. The pill above the message box is the closest place that never scrolls away.

## Install

Paseo 0.21.5 or later, with plugins turned on (Settings > Plugins).

```bash
git clone git@github.com:jsnchn/paseo-plugin-marquee.git
cd paseo-plugin-marquee
npm install
paseo plugin install "$PWD"
```

You can also install from GitHub directly. If the repository is private, the daemon machine needs Git access to it.

```bash
paseo plugin install github:jsnchn/paseo-plugin-marquee --ref main
```

## Commands

Type these in the composer of an agent tab. Marquee does not send them to the agent.

| Command | Result |
| --- | --- |
| `/marquee` | Updates Asked, Happened, and Left off. The title stays. |
| `/marquee <note>` | Same, and the summarizer follows your note: `/marquee focus on the login bug`. |
| `/marquee retitle` | Writes a new title, removes the lock, and updates the other lines. Same as the refresh button. |
| `/marquee title <text>` | Sets the title and locks it. |
| `/marquee ask <text>` | Sets Asked. A refresh, or an update in the first three turns, can rewrite it. |
| `/marquee happened <text>` | Sets Happened. The next update can rewrite it. `sofar` also works. |
| `/marquee leftoff <text>` | Sets Left off. The next update can rewrite it. `now` also works. |
| `/marquee help` | Shows the commands as a toast. |

## Settings

Settings > Plugins > Marquee:

- **Model**: the model that writes the brief. The default is the model of each session. Pick a small model to lower the cost.
- **Update subagents after each turn**: off by default. Subagents still get a brief on request.

## How it works

- `agent.turn.after` starts an update after each completed or failed turn. Canceled turns are skipped. `agent.turn.before` writes the first brief for a session that has none, so a new tab gets its name early.
- Each update runs a short background agent with the chosen model, a JSON output schema, and no tools. Marquee archives it when it finishes. Updates for one agent run one at a time, and a burst of turns causes one extra update, not one per turn.
- The summarizer sees the previous brief, up to 14,000 characters of recent activity, and, for the Asked line, up to 4,000 characters from the start of the session.
- The brief is stored in agent metadata under `marquee`. `marquee.busy` marks a running update.
- The plugin SDK has no rename call, so Marquee runs `paseo agent update <id> --name=<title>`. It tries `PASEO_CLI`, then `paseo` on `PATH`, then `/Applications/Paseo.app/Contents/Resources/bin/paseo`. A failed rename is logged, and the brief still updates.

## Cost

Every finished turn costs one extra model session. With the default setting, that session uses the same model as the agent. Choose a smaller model in settings if that is too expensive.

## Develop

```bash
npm install
npm run typecheck
paseo plugin reload marquee
paseo plugin logs marquee
```

Code layout:

- `index.client.tsx`: registers the pill, the settings screen, and `/marquee`.
- `client/marquee.tsx`: the pill and the brief it opens.
- `client/settings.tsx`: the settings screen.
- `index.server.ts`: hooks, RPC handlers, and the per-agent update queue.
- `server/marquee.ts`: reads the timeline, runs the summarizer, and renames the tab.
- `shared/marquee.ts`: the metadata schema, RPC contracts, and settings.
