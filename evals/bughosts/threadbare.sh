#!/usr/bin/env bash
# Prints the folder holding the host game at <commit>, prepared and imported, creating it on first use.
# The game is not stored in this repository (parts of its art may not be redistributed): it is cloned from
# its official repository into the engine lab once, and every case copies from there.
#   bash threadbare.sh <commit>        -> prints F:/engine-lab/bughosts/threadbare/<commit12>
set -euo pipefail
commit="$1"
lab="${GDSP_LAB:-F:/engine-lab}"
godot="${GDSP_GODOT:-$lab/godot/Godot_v4.8-stable_win64_console.exe}"
clone="$lab/bugsrc/threadbare"
out="$lab/bughosts/threadbare/${commit:0:12}"
if [ ! -f "$out/.prepared" ]; then
  here="$(cd "$(dirname "$0")" && pwd)"
  mkdir -p "$lab/bugsrc" "$lab/bughosts/threadbare"
  [ -d "$clone/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone --quiet --filter=blob:none https://github.com/endlessm/threadbare.git "$clone" >&2
  git -C "$clone" checkout --quiet --force "$commit" >&2
  git -C "$clone" lfs pull >&2
  python -X utf8 "$here/threadbare_prepare.py" "$clone" "$out" >&2
  # Two passes: the first one registers the add-on importers, the second imports what needed them.
  ( cd "$out" && "$godot" --headless --path . --import >/dev/null 2>&1 || true; "$godot" --headless --path . --import > import.log 2>&1 || true ) 
  mv "$out/import.log" "$out/../${commit:0:12}.import.log" 2>/dev/null || true
  touch "$out/.prepared"
fi
echo "$out"
