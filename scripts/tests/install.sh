#!/bin/sh
# Tests scripts/install.sh against a made-up release in a scratch folder. Nothing is downloaded.
#
#   sh scripts/tests/install.sh        (on Linux or macOS; on Windows, inside scripts/in-docker.sh)
set -u

here=$(cd "$(dirname "$0")" && pwd)
install=$here/../install.sh
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
passed=0
failed=0

check() {
  if [ "$2" = "$3" ]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    echo "FAIL: $1"
    echo "  expected: $3"
    echo "  got:      $2"
  fi
}

has() {
  case $2 in
    *"$3"*) passed=$((passed + 1)) ;;
    *)
      failed=$((failed + 1))
      echo "FAIL: $1"
      echo "  expected to find: $3"
      echo "  in:               $2"
      ;;
  esac
}

case "$(uname -s) $(uname -m)" in
  "Linux x86_64") target=x86_64-unknown-linux-musl ;;
  "Darwin arm64") target=aarch64-apple-darwin ;;
  "Darwin x86_64") target=x86_64-apple-darwin ;;
  *)
    echo "install tests: nothing to test on $(uname -s) $(uname -m)"
    exit 0
    ;;
esac

sums() {
  (cd "$1" && if command -v sha256sum >/dev/null 2>&1; then sha256sum touchgrass-*; else shasum -a 256 touchgrass-*; fi > SHA256SUMS)
}

# A release folder holding the given versions, each a "touchgrass" that says which it is.
release() {
  dir=$1
  shift
  mkdir -p "$dir"
  for version in "$@"; do
    name=touchgrass-$version-$target
    mkdir -p "$scratch/pack/$name"
    printf '#!/bin/sh\necho "touchgrass %s"\n' "$version" > "$scratch/pack/$name/touchgrass"
    chmod 755 "$scratch/pack/$name/touchgrass"
    tar -C "$scratch/pack" -czf "$dir/$name.tar.gz" "$name"
  done
  sums "$dir"
}

release "$scratch/one" 0.1.0
out=$(sh "$install" --from "$scratch/one" --to "$scratch/bin" 2>&1)
check "installing from a folder succeeds" "$?" 0
has "it says what it installed and where" "$out" "touchgrass 0.1.0 is at $scratch/bin/touchgrass"
has "it says when the folder is not on the PATH" "$out" "is not on your PATH"
check "what was installed runs" "$("$scratch/bin/touchgrass" version 2>&1)" "touchgrass 0.1.0"
check "no temporary copy is left" "$(ls "$scratch/bin")" "touchgrass"

out=$(PATH="$scratch/bin:$PATH" sh "$install" --from "$scratch/one" --to "$scratch/bin" 2>&1)
check "installing over an old copy succeeds" "$?" 0
case $out in
  *"not on your PATH"*) check "nothing is said about a PATH that is right" "said" "silent" ;;
  *) passed=$((passed + 1)) ;;
esac

release "$scratch/two" 0.1.0 0.2.0
sh "$install" --from "$scratch/two" --to "$scratch/latest" >/dev/null 2>&1
check "with no version asked for, the last is taken" "$("$scratch/latest/touchgrass" version 2>&1)" "touchgrass 0.2.0"
sh "$install" --from "$scratch/two" --to "$scratch/asked" --version v0.1.0 >/dev/null 2>&1
check "a version can be asked for, with or without the v" "$("$scratch/asked/touchgrass" version 2>&1)" "touchgrass 0.1.0"
out=$(sh "$install" --from "$scratch/two" --to "$scratch/none" --version 0.3.0 2>&1)
check "a version that is not there fails" "$?" 1
has "and says which file is missing" "$out" "no touchgrass-0.3.0-$target.tar.gz"

release "$scratch/tampered" 0.1.0
echo "tampered" >> "$scratch/tampered/touchgrass-0.1.0-$target.tar.gz"
out=$(sh "$install" --from "$scratch/tampered" --to "$scratch/tampered-bin" 2>&1)
check "a file that does not match its checksum fails" "$?" 1
has "and says so" "$out" "does not match its checksum"
check "and nothing is installed" "$(ls "$scratch/tampered-bin" 2>/dev/null)" ""

release "$scratch/unsigned" 0.1.0
rm "$scratch/unsigned/SHA256SUMS"
out=$(sh "$install" --from "$scratch/unsigned" --to "$scratch/unsigned-bin" 2>&1)
check "a folder with no checksums fails" "$?" 1
has "and says so" "$out" "no SHA256SUMS"

release "$scratch/broken" 0.1.0
printf '#!/bin/sh\nexit 3\n' > "$scratch/pack/touchgrass-0.1.0-$target/touchgrass"
tar -C "$scratch/pack" -czf "$scratch/broken/touchgrass-0.1.0-$target.tar.gz" "touchgrass-0.1.0-$target"
sums "$scratch/broken"
out=$(sh "$install" --from "$scratch/broken" --to "$scratch/broken-bin" 2>&1)
check "a program that will not run fails the install" "$?" 1
has "and says so" "$out" "would not run"

out=$(sh "$install" --frm x 2>&1)
check "an unknown option is refused" "$?" 2
out=$(sh "$install" --to 2>&1)
check "an option with no value is refused" "$?" 2
out=$(sh "$install" --from "$scratch/nowhere" 2>&1)
check "a folder that is not there fails" "$?" 1
out=$(sh "$install" --help 2>&1)
has "help lists the options" "$out" "--from DIR"

# Downloading: a folder laid out like the releases on GitHub stands in for them.
if command -v curl >/dev/null 2>&1; then
  site=$scratch/site
  mkdir -p "$site/releases/download/v0.2.0"
  release "$site/releases/download/v0.2.0" 0.2.0
  sums "$site/releases/download/v0.2.0"
  out=$(TOUCHGRASS_URL="file://$site" sh "$install" --version 0.2.0 --to "$scratch/dl" 2>&1)
  check "a named version is downloaded and installed" "$?" 0
  check "what was downloaded runs" "$("$scratch/dl/touchgrass" version 2>&1)" "touchgrass 0.2.0"
  out=$(TOUCHGRASS_URL="file://$site" sh "$install" --version 9.9.9 --to "$scratch/dl9" 2>&1)
  check "a version with no release fails" "$?" 1
  has "and says which file it could not get" "$out" "could not download touchgrass-9.9.9"
  echo tampered >> "$site/releases/download/v0.2.0/touchgrass-0.2.0-$target.tar.gz"
  out=$(TOUCHGRASS_URL="file://$site" sh "$install" --version 0.2.0 --to "$scratch/dl-bad" 2>&1)
  check "a download that does not match its checksum is refused" "$?" 1
  installed=no
  [ -e "$scratch/dl-bad/touchgrass" ] && installed=yes
  check "and nothing is installed from it" "$installed" no
  if [ "$target" = x86_64-unknown-linux-musl ]; then
    # Version 1.0.0 named its Linux build differently, and can still be asked for.
    (
      target=x86_64-unknown-linux-gnu
      release "$site/releases/download/v0.1.0" 0.1.0
    )
    out=$(TOUCHGRASS_URL="file://$site" sh "$install" --version 0.1.0 --to "$scratch/dl-old" 2>&1)
    check "a release from before the static Linux build is still installed" "$?" 0
    check "and it runs" "$("$scratch/dl-old/touchgrass" version 2>&1)" "touchgrass 0.1.0"
    out=$(sh "$install" --from "$site/releases/download/v0.1.0" --to "$scratch/from-old" 2>&1)
    check "also from a folder" "$?" 0
  fi
  out=$(TOUCHGRASS_URL="file://$scratch/empty-site" sh "$install" --to "$scratch/dl-none" 2>&1)
  check "with no release to be found, it fails" "$?" 1
  has "and suggests naming a version" "$out" "Pass --version"
fi

echo "install tests: $passed passed, $failed failed"
[ "$failed" -eq 0 ]
