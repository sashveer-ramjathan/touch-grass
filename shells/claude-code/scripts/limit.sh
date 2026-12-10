#!/bin/sh
# Run by the plugin's hooks (hooks/hooks.json).
#
#   limit.sh hit     a usage limit just stopped Claude: note the time, and open the meadow if the
#                    plugin's "Open the meadow when a limit is reached" option is on
#   limit.sh clear   a turn finished normally, so the limit is over: forget the note
#
# The note is a small file next to the saved progress, which the status line script reads. A hook
# cannot print a message when a limit stops Claude, so the status line is where the nudge shows.
set -u
here=$(dirname "$0")
. "$here/state.sh"

file=$(state_file)
[ -n "$file" ] || exit 0
note="$(dirname "$file")/claude-limit"

case "${1:-}" in
  hit)
    mkdir -p "$(dirname "$note")" && date +%s >"$note"
    case "${CLAUDE_PLUGIN_OPTION_OPEN_ON_LIMIT:-}" in
      true | 1) sh "$here/open.sh" >/dev/null 2>&1 ;;
    esac
    ;;
  clear) rm -f "$note" ;;
esac
exit 0
