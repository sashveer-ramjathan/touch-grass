#!/usr/bin/env bash
# Runs a command in a Linux Rust container with this repo mounted, for machines where freshly
# compiled programs are not allowed to run natively.
#
#   scripts/in-docker.sh cargo test --workspace
#
# Toolchain, crate downloads and build output live in named volumes, so only the first run is slow.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
case "$(uname -s)" in MINGW* | MSYS*) root="$(cygpath -m "$root")" ;; esac
tty=()
[ -t 0 ] && [ -t 1 ] && tty=(-it)
MSYS_NO_PATHCONV=1 exec docker run --rm "${tty[@]}" \
  -v "$root:/work" -w /work \
  -v touch-grass-rustup:/usr/local/rustup \
  -v touch-grass-registry:/usr/local/cargo/registry \
  -v touch-grass-target:/target \
  -e CARGO_TARGET_DIR=/target -e CARGO_TERM_COLOR="${CARGO_TERM_COLOR:-auto}" \
  -e COLUMNS -e LINES \
  rust:1-slim "$@"
