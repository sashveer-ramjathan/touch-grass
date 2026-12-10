#!/bin/sh
# Copies the Touch Grass mod into Herdr's mods folder, where Herdr picks it up at once.
#
#   sh shells/herdr/install.sh            install or update
#   sh shells/herdr/install.sh --remove   take it out again
#
# HERDR_APP_HOME says where Herdr's home is, if it is not ~/.config/herdr-app.
set -eu

here=$(cd "$(dirname "$0")" && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
target=$home/mods/touch-grass

if [ ! -d "$home/mods" ]; then
  echo "install: no Herdr mods folder at $home/mods. Is Herdr installed? Set HERDR_APP_HOME if its home is elsewhere." >&2
  exit 1
fi

if [ "${1:-}" = "--remove" ]; then
  rm -rf "$target"
  echo "install: removed $target"
  exit 0
fi

# Replace the whole folder, so a file dropped from a later version does not linger.
rm -rf "$target"
mkdir -p "$target/icons"
cp "$here/touch-grass/"*.js "$here/touch-grass/mod.json" "$target/"
cp "$here/touch-grass/icons/"*.svg "$target/icons/"
echo "install: copied the mod to $target"

if command -v herdr-app >/dev/null 2>&1; then
  herdr-app check "$target"
else
  echo "install: herdr-app is not on your PATH, so the mod was not checked. Herdr reports load errors in 'herdr-app status'."
fi
