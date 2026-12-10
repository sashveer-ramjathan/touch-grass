#!/usr/bin/env bash
# Runs a command for the IntelliJ plugin in a Linux container that has Gradle and a JDK, with this
# repo mounted, for machines where freshly built programs are not allowed to run natively.
#
#   shells/intellij/in-docker.sh ./gradlew test buildPlugin
#
# Gradle's downloads (among them the IDE the plugin is compiled against, well over a gigabyte) live
# in named volumes, so only the first run is slow. The build output stays in shells/intellij/build.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
case "$(uname -s)" in MINGW* | MSYS*) root="$(cygpath -m "$root")" ;; esac
tty=()
[ -t 0 ] && [ -t 1 ] && tty=(-it)
MSYS_NO_PATHCONV=1 exec docker run --rm "${tty[@]}" \
  -v "$root:/work" -w /work/shells/intellij \
  -v touch-grass-gradle:/home/gradle/.gradle \
  -v touch-grass-intellij-platform:/work/shells/intellij/.intellijPlatform \
  -e GRADLE_OPTS="-Dorg.gradle.daemon=false" \
  gradle:9.9.3-jdk21 "$@"
