#!/bin/sh
# Installs the terminal app (touchgrass) from a release, on macOS and Linux.
#
#   sh scripts/install.sh                    the latest release
#   sh scripts/install.sh --version 0.1.0    that release
#   sh scripts/install.sh --from DIR         from release files already downloaded into DIR
#   sh scripts/install.sh --to DIR           where to put it (default: ~/.local/bin)
#
# Downloads come straight from the release on GitHub, with curl or wget. Running it again updates.
# On Windows use scripts/install.ps1.
set -eu

repo=${TOUCHGRASS_REPO:-sashveer-ramjathan/touch-grass}
version=
from=
to=${TOUCHGRASS_BIN:-$HOME/.local/bin}

fail() {
  echo "install: $1" >&2
  exit "${2:-1}"
}

while [ $# -gt 0 ]; do
  case $1 in
    --version | --from | --to)
      [ $# -ge 2 ] || fail "$1 needs a value" 2
      case $1 in
        --version) version=${2#v} ;;
        --from) from=$2 ;;
        --to) to=$2 ;;
      esac
      shift 2
      ;;
    -h | --help)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) fail "unknown option '$1' (see --help)" 2 ;;
  esac
done

case "$(uname -s) $(uname -m)" in
  "Linux x86_64") target=x86_64-unknown-linux-gnu ;;
  "Darwin arm64") target=aarch64-apple-darwin ;;
  "Darwin x86_64") target=x86_64-apple-darwin ;;
  MINGW* | MSYS* | CYGWIN*) fail "on Windows use scripts/install.ps1" ;;
  *) fail "there is no build for $(uname -s) $(uname -m). Build it instead: cargo install --path crates/grass-tui" ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

if [ -n "$from" ]; then
  [ -d "$from" ] || fail "$from is not a folder"
  dir=$from
else
  dir=$work/release
  mkdir -p "$dir"
  # TOUCHGRASS_URL is where the releases are; the tests point it at a folder.
  base=${TOUCHGRASS_URL:-https://github.com/$repo}
  if command -v curl >/dev/null 2>&1; then
    fetch() { curl -fsSL --retry 2 -o "$2" "$1"; }
    # The address of the latest release redirects to the page of its tag.
    latest() { curl -fsSLI -o /dev/null -w '%{url_effective}' "$base/releases/latest" | sed -n 's|.*/releases/tag/v||p'; }
  elif command -v wget >/dev/null 2>&1; then
    fetch() { wget -q -O "$2" "$1"; }
    latest() { wget -q -S --spider "$base/releases/latest" 2>&1 | sed -n 's|.*[Ll]ocation: .*/releases/tag/v||p' | tr -d '\r' | tail -n 1; }
  else
    fail "downloading needs curl or wget. Or download the release files yourself and pass --from DIR."
  fi
  if [ -z "$version" ]; then
    version=$(latest) || version=
    [ -n "$version" ] || fail "could not find the latest release at $base/releases (is there one yet?). Pass --version to name one."
  fi
  for file in "touchgrass-$version-$target.tar.gz" SHA256SUMS; do
    fetch "$base/releases/download/v$version/$file" "$dir/$file" ||
      fail "could not download $file for version $version from $base/releases. Does that release exist, and does it have a build for $target?"
  done
fi

# With several versions in the folder and none asked for, the last by name is taken.
archive=
for file in "$dir"/touchgrass-${version:-*}-"$target".tar.gz; do
  [ -f "$file" ] && archive=$file
done
[ -n "$archive" ] || fail "no touchgrass-${version:-*}-$target.tar.gz in $dir"
name=$(basename "$archive")

# Nothing is unpacked, let alone run, until it matches the checksum published with it.
[ -f "$dir/SHA256SUMS" ] || fail "$dir has no SHA256SUMS to check $name against"
want=$(awk -v name="$name" '$2 == name || $2 == "*" name { print $1 }' "$dir/SHA256SUMS")
if command -v sha256sum >/dev/null 2>&1; then
  have=$(sha256sum "$archive" | awk '{ print $1 }')
else
  have=$(shasum -a 256 "$archive" | awk '{ print $1 }')
fi
[ -n "$want" ] && [ "$want" = "$have" ] || fail "$name does not match its checksum, so it was not installed"

tar -xzf "$archive" -C "$work"
binary=$work/${name%.tar.gz}/touchgrass
[ -f "$binary" ] || fail "$name has no touchgrass in it"

# Copied beside the old one and moved over it, so that a meadow that is open keeps running.
mkdir -p "$to"
cp "$binary" "$to/touchgrass.new"
chmod 755 "$to/touchgrass.new"
mv -f "$to/touchgrass.new" "$to/touchgrass"

said=$("$to/touchgrass" version) || fail "installed $to/touchgrass, but it would not run"
echo "install: $said is at $to/touchgrass"
case ":$PATH:" in
  *":$to:"*) ;;
  *) echo "install: $to is not on your PATH. Add it, for example: export PATH=\"$to:\$PATH\"" ;;
esac
