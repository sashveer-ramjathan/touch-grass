#!/bin/sh
# Tests for the plugin's scripts. They run against stand-ins for `code`, `touchgrass` and the
# terminal programs, in a scratch folder, so nothing is opened and no real progress is read.
#
#   sh shells/claude-code/tests/run.sh
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
failed=0

# A PATH with only the system's own tools, plus the stand-ins each test puts in $bin.
bin="$scratch/bin"
plain=/usr/bin:/bin

# stand_in <name> [body]: a fake program in $bin.
stand_in() {
  mkdir -p "$bin"
  printf '#!/bin/sh\n%s\n' "${2:-exit 0}" >"$bin/$1"
  chmod +x "$bin/$1"
}
fresh() { rm -rf "$bin" "$scratch/state" "$scratch/log"; mkdir -p "$bin" "$scratch/state"; }

# check <what> <expected substring> <actual>
check() {
  case "$3" in
    *"$2"*) printf 'ok    %s\n' "$1" ;;
    *)
      printf 'FAIL  %s\n      wanted: %s\n      got:    %s\n' "$1" "$2" "$3"
      failed=1
      ;;
  esac
}
# refuse <what> <unwanted substring> <actual>
refuse() {
  case "$3" in
    *"$2"*)
      printf 'FAIL  %s\n      did not want: %s\n      got:          %s\n' "$1" "$2" "$3"
      failed=1
      ;;
    *) printf 'ok    %s\n' "$1" ;;
  esac
}

open() { PATH="$bin:$plain" DISPLAY=:0 TOUCHGRASS_DRY_RUN=1 sh "$root/scripts/open.sh"; }
status() { TOUCHGRASS_STATE="$scratch/state/state.json" sh "$root/scripts/status.sh"; }
day=$(($(date +%s) / 86400))
now=$(date +%s)

# --- open.sh ---------------------------------------------------------------------------------

fresh
stand_in code 'case "$1" in --list-extensions) echo other.thing; echo Touch-Grass.touch-grass ;; esac'
stand_in touchgrass
stand_in x-terminal-emulator
out=$(open)
check 'VS Code is preferred when the extension is installed' 'Opened the meadow in VS Code.' "$out"
check 'it opens the link the extension answers' 'code --open-url vscode://touch-grass.touch-grass/open' "$out"

fresh
stand_in code 'case "$1" in --list-extensions) echo other.thing ;; esac'
stand_in touchgrass
stand_in x-terminal-emulator
out=$(open)
check 'without the extension it falls back to the terminal app' 'Opened the meadow in a new terminal window.' "$out"
check 'the terminal app is what gets run' 'touchgrass' "$out"
refuse 'and VS Code is left alone' 'open-url' "$out"

fresh
stand_in code 'case "$1" in --list-extensions) echo touch-grass.touch-grass ;; esac'
stand_in touchgrass
stand_in x-terminal-emulator
out=$(TOUCHGRASS_OPEN_WITH=terminal open)
check 'TOUCHGRASS_OPEN_WITH=terminal skips VS Code' 'new terminal window' "$out"
out=$(TOUCHGRASS_OPEN_WITH=vscode open)
check 'TOUCHGRASS_OPEN_WITH=vscode uses VS Code' 'in VS Code' "$out"

fresh
out=$(open)
code=$?
check 'with nothing installed it says so' 'The meadow is not installed here' "$out"
check 'and fails' 1 "$code"

fresh
stand_in code 'case "$1" in --list-extensions) echo touch-grass.touch-grass ;; *) echo "$@" >>"'"$scratch"'/log" ;; esac'
PATH="$bin:$plain" sh "$root/scripts/open.sh" >/dev/null
sleep 1
check 'for real, it runs the command it said it would' '--open-url vscode://touch-grass.touch-grass/open' "$(cat "$scratch/log" 2>/dev/null)"

# --- status.sh -------------------------------------------------------------------------------

fresh
check 'no saved progress yet' 'grass: not touched yet' "$(status </dev/null)"

printf '{\n  "version": 1,\n  "xp": 700,\n  "streak": 4,\n  "best_streak": 9,\n  "last_day": %s\n}\n' "$day" >"$scratch/state/state.json"
out=$(status </dev/null)
check 'a streak touched today' 'grass: 4 days' "$out"
refuse 'says nothing more' 'not yet' "$out"

printf '{"streak": 4, "last_day": %s}\n' "$((day - 1))" >"$scratch/state/state.json"
check 'a streak not yet kept today' 'grass: 4 days, not yet today' "$(status </dev/null)"

printf '{\n "streak": 1,\n "last_day": %s\n}\n' "$day" >"$scratch/state/state.json"
check 'one day is singular' 'grass: 1 day' "$(status </dev/null)"
refuse 'and not plural' '1 days' "$(status </dev/null)"

printf '{\n "streak": 6,\n "last_day": %s\n}\n' "$((day - 3))" >"$scratch/state/state.json"
check 'a streak that lapsed is not shown as one' 'grass: not touched lately' "$(status </dev/null)"

printf '{\n "streak": 4,\n "last_day": %s\n}\n' "$day" >"$scratch/state/state.json"
out=$(printf '{"session_id":"x","rate_limits":{"five_hour":{"used_percentage":93.5,"resets_at":%s},"seven_day":{"used_percentage":12}}}' "$((now + 3600))" | status)
check 'a limit that is close is mentioned' 'grass: 4 days, limit close' "$out"

out=$(printf '{"rate_limits": {\n "five_hour": {"used_percentage": 100, "resets_at": %s}}}' "$((now + 3600))" | status)
check 'a limit that is reached takes over the line' 'grass: limit reached until ' "$out"
check 'with the nudge' 'go touch grass' "$out"

out=$(printf '{"rate_limits":{"five_hour":{"used_percentage":20},"seven_day":{"used_percentage":100,"resets_at":%s}}}' "$((now + 90000))" | status)
check 'the weekly limit counts too' 'limit reached' "$out"

out=$(printf '{"model":{"display_name":"x"},"cost":{"total_cost_usd":1}}' | status)
check 'a session with no limits reported is just the streak' 'grass: 4 days' "$out"
refuse 'with no limit words' 'limit' "$out"

# --- limit.sh --------------------------------------------------------------------------------

fresh
printf '{\n "streak": 2,\n "last_day": %s\n}\n' "$day" >"$scratch/state/state.json"
stand_in code 'case "$1" in --list-extensions) echo touch-grass.touch-grass ;; *) echo "$@" >>"'"$scratch"'/log" ;; esac'
limit() { PATH="$bin:$plain" TOUCHGRASS_STATE="$scratch/state/state.json" sh "$root/scripts/limit.sh" "$@"; }

limit hit
check 'a limit is noted next to the saved progress' "$scratch/state/claude-limit" "$(ls "$scratch/state/claude-limit" 2>&1)"
check 'and the status line shows it without any figures from Claude Code' 'limit reached, go touch grass' "$(status </dev/null)"
sleep 1
refuse 'the meadow is not opened unless the option is on' 'open-url' "$(cat "$scratch/log" 2>/dev/null)"

limit clear
check 'a finished turn clears the note' 'grass: 2 days' "$(status </dev/null)"
refuse 'so the nudge goes' 'limit' "$(status </dev/null)"

CLAUDE_PLUGIN_OPTION_OPEN_ON_LIMIT=true limit hit
sleep 1
check 'with the option on, a limit opens the meadow' '--open-url' "$(cat "$scratch/log" 2>/dev/null)"

printf '%s\n' "$((now - 20000))" >"$scratch/state/claude-limit"
refuse 'a note older than the limit window is ignored' 'limit' "$(status </dev/null)"

[ "$failed" = 0 ] && echo 'all passed'
exit "$failed"
