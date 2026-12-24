#!/bin/sh
# Runs the React screens and the Blood window, each reading the other's lines.
# Usage: desktop/blood-launch.sh <build output directory>
set -eu
out=$1
pipes=$(mktemp -d)
trap 'rm -rf "$pipes"' EXIT
mkfifo "$pipes/presses"
# The Blood window has text fields, so the screens may send them.
export READTHROUGH_INPUTS=1
# Either side ends when the other closes its pipe.
"$out/qjs" "$out/helper.mjs" < "$pipes/presses" | "$out/readthrough-blood" > "$pipes/presses"
