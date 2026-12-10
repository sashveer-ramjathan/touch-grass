#!/bin/sh
# Prints one short status line segment: the streak, whether grass was touched today, and a nudge
# when a usage limit is reached or close.
#
# Claude Code runs a status line command with a JSON description of the session on standard input.
# This reads only the usage limits from it, and otherwise only the saved progress file. It makes no
# network requests. Use it as the status line, or call it from your own status line script and add
# its output to yours.
#
#   grass: 4 days                              touched today, streak of four
#   grass: 4 days, not yet today               the streak ends tonight unless you go
#   grass: limit reached until 14:30, go touch grass
set -u
here=$(dirname "$0")
. "$here/state.sh"

# Limits are checked five hours at a time; a note older than that is stale.
WINDOW=18000

input=''
[ -t 0 ] || input=$(cat | tr -d '\n\r')
# field <window> <name>: a whole number from one of the usage windows Claude Code reports, such as
# "five_hour": {"used_percentage": 42.5, "resets_at": 1767000000}. Each window is a JSON object with
# no objects inside it. Prints nothing if the window or the number is missing.
field() {
  printf '%s' "$input" |
    sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*{\([^}]*\)}.*/\1/p' |
    sed -n 's/.*"'"$2"'"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p'
}

file=$(state_file)
now=$(date +%s)

# clock <seconds since 1970>: the local time of day, with GNU or BSD date.
clock() {
  date -d "@$1" +%H:%M 2>/dev/null || date -r "$1" +%H:%M 2>/dev/null
}

# The fullest of the two windows decides: reached at 100%, close from 90%.
limit=''
resets=''
for window in five_hour seven_day; do
  used=$(field "$window" used_percentage)
  [ -n "$used" ] || continue
  if [ "$used" -ge 100 ]; then
    limit=reached
    resets=$(field "$window" resets_at)
    break
  fi
  [ "$used" -ge 90 ] && limit=close
done
# The limit hook's note says a limit stopped Claude even where Claude Code reports no percentages.
if [ -n "$file" ] && [ -f "$(dirname "$file")/claude-limit" ]; then
  noted=$(head -n 1 "$(dirname "$file")/claude-limit" | tr -cd '0-9')
  [ -n "$noted" ] && [ $((now - noted)) -lt "$WINDOW" ] && limit=reached
fi

if [ "$limit" = reached ]; then
  until=''
  [ -n "$resets" ] && [ "$resets" -gt "$now" ] && until=$(clock "$resets")
  echo "grass: limit reached${until:+ until $until}, go touch grass"
  exit 0
fi

if [ -z "$file" ] || [ ! -f "$file" ]; then
  segment='grass: not touched yet'
else
  streak=$(number streak "$file")
  last=$(number last_day "$file")
  day=$(today)
  # A streak survives until the end of the day after the last visit.
  [ $((day - last)) -gt 1 ] && streak=0
  case "$streak" in
    0) segment='grass: not touched lately' ;;
    1) segment='grass: 1 day' ;;
    *) segment="grass: $streak days" ;;
  esac
  [ "$streak" -gt 0 ] && [ "$last" -lt "$day" ] && segment="$segment, not yet today"
fi
[ "$limit" = close ] && segment="$segment, limit close"
echo "$segment"
