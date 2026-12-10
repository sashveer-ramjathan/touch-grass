# Touch Grass for Claude Code

Waiting on Claude is a natural moment to touch grass. This plugin ties the two together.

- **`/touch-grass:open`** opens the meadow: in VS Code if the Touch Grass extension is installed
  there, otherwise the terminal app (`touchgrass`) in a new terminal window.
- **When a usage limit stops Claude**, the status line says so and tells you to go touch grass,
  with the time the limit resets when Claude Code reports it. Turn on the plugin's one option and
  the meadow opens by itself instead.
- **A status line segment** shows your streak and whether you have been today.
- **A break pays.** A minute in the meadow while a limit is running earns bonus XP and, the first
  time, the Well-timed break badge. One limit pays once.

## Install

```
/plugin marketplace add sashveer-ramjathan/touch-grass
/plugin install touch-grass@touch-grass
```

From a clone of this repository, give its path to the first command in place of
`sashveer-ramjathan/touch-grass`. Outside a session the same two are `claude plugin marketplace add ...`
and `claude plugin install touch-grass@touch-grass`.

To update: `claude plugin marketplace update touch-grass`, then
`claude plugin update touch-grass@touch-grass`, or turn on auto-update for the marketplace. On Windows the
plugin's scripts need Git Bash, which Claude Code normally uses already.

## The status line

Claude Code lets a plugin's hooks act when a limit is reached but not print anything, so the nudge
shows in the status line, and a plugin cannot set the status line for you. Add this to
`~/.claude/settings.json`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "sh -c 'sh \"$(ls -d ~/.claude/plugins/cache/touch-grass/touch-grass/*/ | tail -n 1)scripts/status.sh\"'"
  }
}
```

If you already have a status line script, call `scripts/status.sh` from it with the same standard
input and add its output to yours. It prints one short segment:

| It prints | When |
| --- | --- |
| `grass: 4 days` | You have a four-day streak and have been today. |
| `grass: 4 days, not yet today` | The streak ends tonight unless you go. |
| `grass: 4 days, limit close` | A usage limit is at 90% or more. |
| `grass: limit reached until 14:30, go touch grass` | A usage limit has stopped Claude. |
| `grass: not touched yet` | No progress is saved on this machine. |

## Option

`/plugin` then **touch-grass** then **Configure**:

| Option | What it does |
| --- | --- |
| Open the meadow when a limit is reached | Off by default. On: the meadow opens by itself when a usage limit stops Claude. |

`TOUCHGRASS_OPEN_WITH=vscode` or `=terminal` in your environment makes `/touch-grass:open` use only
that one.

## What it reads and writes

The scripts read the saved progress file the other Touch Grass apps share (`TOUCHGRASS_STATE`
overrides where it is), and the usage limits Claude Code hands a status line. When a limit stops
Claude they write a one-line note, `claude-limit`, next to the progress file, and delete it when a
turn next finishes. They make no network requests and send nothing anywhere.

## Test

```sh
sh shells/claude-code/tests/run.sh
node shells/claude-code/tests/manifests.mjs
claude plugin validate shells/claude-code
```
