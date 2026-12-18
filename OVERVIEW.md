Marquee adds a short brief to every agent tab. When you come back to a long session, the brief tells you where the session started, what happened, and where it was left off. Marquee also names the tab with the brief's title, so you can find the right tab faster.

Each brief has four parts:

- **Title**: a short, specific name for the session. The tab label uses the same text.
- **Asked**: what the session was started to do.
- **So far**: what was done or discussed.
- **Now**: the current objective, status, or open question.

## How it works

After each finished turn, Marquee reads the recent conversation and asks a model to update the brief. The model runs as a short background agent with no tools, and Marquee archives that agent when it finishes. A session with no brief gets one as soon as its next turn starts, so a new tab gets its name early.

The title changes rarely. Marquee writes it on the first update and reconsiders it every sixth turn. When you edit the title, or rename the tab in Paseo, Marquee keeps your title and shows a lock. Only the refresh button, or `/marquee retitle`, writes a new title and removes the lock.

The brief is a card at the end of each chat, above the turn status row. Paseo has no plugin slot at the top of a chat, so the card scrolls with the conversation. Chats open at the bottom, so the card is in view when you return to a tab. Press the chevron or the title to fold the card to the title only.

A pill above the message box shows the title and stays in view while you scroll. Paseo shortens pill labels to about 20 characters. Press the pill to open the full brief. On a phone, it opens as a bottom sheet.

## Commands

Type these in the composer of an agent tab. Marquee does not send them to the agent.

| Command | Result |
| --- | --- |
| `/marquee` | Updates the Asked, So far, and Now lines now. The title stays. |
| `/marquee <note>` | Updates the same lines and follows your note, for example `/marquee focus on the login bug`. |
| `/marquee retitle` | Writes a new title, removes the lock, and updates the other lines. The refresh button on the card does the same. |
| `/marquee title <text>` | Sets the title and locks it. |
| `/marquee ask <text>` | Sets the Asked line. A refresh, or an update in the first three turns, can rewrite it. |
| `/marquee sofar <text>` | Sets the So far line. The next update can rewrite it. |
| `/marquee now <text>` | Sets the Now line. The next update can rewrite it. |
| `/marquee collapse` or `/marquee expand` | Folds or unfolds the card. |
| `/marquee help` | Shows the commands. |

## Settings

Open Settings, then Plugins, then Marquee.

- **Model**: the model that writes the brief. The default is the model of each session.
- **Update subagents after each turn**: off by default. When it is off, a subagent gets a brief only when you ask for one with `/marquee` or the card's button.

## Data, cost, and limits

- Marquee reads the agent's conversation through Paseo. It sends up to 14,000 characters of recent activity, and up to 4,000 characters from the start of the session, to the chosen model through that model's provider in Paseo. It stores the brief in the agent's metadata on the daemon.
- Each update is one short model session. The default uses each session's own model, which can be expensive with a large model. Choose a smaller model in settings to lower the cost.
- Background agents and archived agents get no brief. A canceled turn does not start an update.
- Marquee renames tabs with the Paseo CLI. It looks for the CLI in `PASEO_CLI`, on the daemon's `PATH`, and in the macOS app bundle. If it cannot find the CLI, the brief still updates, but the tab keeps its old label.
- Requires Paseo 0.21.5 or later.
