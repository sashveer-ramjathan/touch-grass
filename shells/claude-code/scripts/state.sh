#!/bin/sh
# Shared by the other scripts: where saved progress is kept, and reading numbers out of it. The
# terminal app and the editor extensions keep progress in this same file.

# Prints the path of the state file, or nothing if the environment does not say where it is.
state_file() {
  if [ -n "${TOUCHGRASS_STATE:-}" ]; then
    printf '%s\n' "$TOUCHGRASS_STATE"
    return
  fi
  case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*) [ -n "${APPDATA:-}" ] && printf '%s\n' "$APPDATA/touch-grass/state.json" ;;
    Darwin) [ -n "${HOME:-}" ] && printf '%s\n' "$HOME/Library/Application Support/touch-grass/state.json" ;;
    *)
      if [ -n "${XDG_STATE_HOME:-}" ]; then
        printf '%s\n' "$XDG_STATE_HOME/touch-grass/state.json"
      elif [ -n "${HOME:-}" ]; then
        printf '%s\n' "$HOME/.local/state/touch-grass/state.json"
      fi
      ;;
  esac
}

# number <key> <file>: the whole number saved under a key, or 0. The file may be on one line or many.
# The quote before the key keeps "streak" from matching "best_streak".
number() {
  found=$(tr -d '\n\r' <"$2" 2>/dev/null | sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p')
  printf '%s\n' "${found:-0}"
}

# Today as a day number, counted in UTC as the apps count it.
today() {
  echo $(($(date +%s) / 86400))
}
