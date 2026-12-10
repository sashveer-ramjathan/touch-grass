#!/usr/bin/env bash
# Builds the WebAssembly core and its JavaScript bindings into web/pkg, which the VS Code view and
# the IntelliJ panel load.
#
#   scripts/build-web.sh                      on a machine that can run what it compiles
#   scripts/in-docker.sh scripts/build-web.sh otherwise
#
# The wasm-bindgen tool must be the same version as the crate, so it is installed from Cargo.lock's
# version the first time: into the build folder, or into TOUCHGRASS_TOOLS if that is set.
set -euo pipefail
cd "$(dirname "$0")/.."

version="$(grep -A1 '^name = "wasm-bindgen"$' Cargo.lock | sed -n 's/^version = "\(.*\)"$/\1/p')"
[ -n "$version" ] || { echo "build-web: no wasm-bindgen version in Cargo.lock" >&2; exit 1; }
target="${CARGO_TARGET_DIR:-target}"
tools="${TOUCHGRASS_TOOLS:-$target/tools}"
bindgen="$tools/bin/wasm-bindgen"

if ! "$bindgen" --version 2>/dev/null | grep -qF "$version"; then
  echo "build-web: installing wasm-bindgen $version (first run only)"
  cargo install wasm-bindgen-cli --version "$version" --locked --root "$tools" --quiet
fi

cargo build -p grass-wasm --target wasm32-unknown-unknown --release --locked
rm -rf web/pkg
"$bindgen" --target web --out-dir web/pkg --remove-name-section --remove-producers-section \
  "$target/wasm32-unknown-unknown/release/grass_wasm.wasm"
rm -f web/pkg/.gitignore
ls -l web/pkg | awk 'NR > 1 { printf "build-web: %s %d bytes\n", $NF, $5 }'
