#!/bin/sh
# Opens the meadow in the best place this machine has, and says in one line what it did.
#
#   1. VS Code, if the Touch Grass extension is installed there (a link the extension answers).
#   2. The terminal app, `touchgrass`, in a new terminal window.
#
# TOUCHGRASS_OPEN_WITH=vscode or =terminal tries only that one (auto tries both, in that order).
# TOUCHGRASS_DRY_RUN=1 prints what would be run instead of running it, for the tests.
# Exit status: 0 if the meadow was opened, 1 if there was nothing to open it with.
set -u

LINK='vscode://touch-grass.touch-grass/open'
EXTENSION='touch-grass.touch-grass'
with="${TOUCHGRASS_OPEN_WITH:-auto}"

have() { command -v "$1" >/dev/null 2>&1; }

# Runs a command detached from this script, or only prints it in a dry run.
launch() {
  if [ "${TOUCHGRASS_DRY_RUN:-}" = 1 ]; then
    printf 'would run: %s\n' "$*"
  else
    "$@" >/dev/null 2>&1 &
  fi
}

in_vscode() {
  have code || return 1
  code --list-extensions 2>/dev/null | tr -d '\r' | grep -qix "$EXTENSION" || return 1
  launch code --open-url "$LINK"
  echo "Opened the meadow in VS Code."
}

in_terminal() {
  have touchgrass || return 1
  case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*)
      if have wt.exe; then
        launch wt.exe new-tab --title "Touch Grass" touchgrass
      else
        # Two slashes: Git Bash would turn a lone /c into a C:\ path.
        launch cmd.exe //c start "Touch Grass" touchgrass
      fi
      ;;
    Darwin)
      launch osascript -e 'tell application "Terminal" to do script "touchgrass"' -e 'tell application "Terminal" to activate'
      ;;
    *)
      [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] || return 1
      if have x-terminal-emulator; then
        launch x-terminal-emulator -e touchgrass
      elif have gnome-terminal; then
        launch gnome-terminal -- touchgrass
      elif have konsole; then
        launch konsole -e touchgrass
      elif have xterm; then
        launch xterm -e touchgrass
      else
        return 1
      fi
      ;;
  esac
  echo "Opened the meadow in a new terminal window."
}

case "$with" in
  vscode) in_vscode && exit 0 ;;
  terminal) in_terminal && exit 0 ;;
  *) { in_vscode || in_terminal; } && exit 0 ;;
esac

if have touchgrass; then
  echo "No window could be opened from here. Run \`touchgrass\` in a terminal to open the meadow."
else
  echo "The meadow is not installed here. Install the Touch Grass extension in VS Code, or put the touchgrass terminal app on your PATH."
fi
exit 1
