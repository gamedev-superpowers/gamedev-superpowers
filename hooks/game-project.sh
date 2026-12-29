#!/bin/sh
# GameDev Superpowers session hook.
# Prints one short note when the working folder looks like a game project, and nothing otherwise.
# It reads file names and a few small manifest files. It writes nothing and uses no network.
# Skills are easy to skip on requests that read like a quick tweak; this note is the reminder.

cd "${CLAUDE_PROJECT_DIR:-$PWD}" 2>/dev/null || exit 0

has() { [ -e "$1" ]; }
mentions() { pattern=$1; shift; grep -q -s -i -E "$pattern" "$@" 2>/dev/null; }

kind=
if has project.godot || has */project.godot; then kind="a Godot"
elif has ProjectSettings/ProjectVersion.txt || has */ProjectSettings/ProjectVersion.txt; then kind="a Unity"
elif has *.uproject || has */*.uproject; then kind="an Unreal"
elif mentions '"\$className"' default.project.json; then kind="a Roblox"
elif has *.rmmzproject; then kind="an RPG Maker MZ"
elif has *.yyp; then kind="a GameMaker"
elif has game.project; then kind="a Defold"
elif has conf.lua && has main.lua; then kind="a LOVE"
elif mentions '"(phaser|three|pixi\.js|@pixi/[a-z-]+|babylonjs|@babylonjs/core|playcanvas|kaboom|kaplay|excalibur|melonjs|matter-js|planck|cannon-es|@dimforge/rapier[0-9a-z-]*|@react-three/fiber)"' package.json; then kind="a web"
elif mentions '^[[:space:]]*(bevy|macroquad|ggez|fyrox|raylib|sdl2|sdl3)[a-z_-]*[[:space:]]*=' Cargo.toml; then kind="a Rust"
elif mentions '(pygame|arcade|pyglet|panda3d|ursina|raylib)' requirements.txt pyproject.toml; then kind="a Python"
elif mentions '(monogame|fna\.|stride\.engine|raylib)' *.csproj; then kind="a .NET"
elif mentions '(raylib|sdl2|sdl3|sfml)' CMakeLists.txt; then kind="a C or C++"
elif mentions '^(import|from) (pygame|arcade|pyglet|ursina)' *.py; then kind="a Python"
elif mentions 'love\.(update|draw|load)' main.lua; then kind="a LOVE"
else
  # A plain browser game: a draw loop and a canvas in the same top-level source file.
  for file in *.js *.ts *.html src/*.js src/*.ts js/*.js; do
    [ -f "$file" ] || continue
    if mentions 'requestAnimationFrame' "$file" && mentions 'getContext|WebGLRenderer|canvas' "$file"; then
      kind="a browser"
      break
    fi
  done
fi

[ -n "$kind" ] || exit 0

printf '%s\n' "This folder is $kind game project and the GameDev Superpowers plugin is installed. A request that changes how the game plays, feels, looks, sounds, performs or syncs is usually bigger than it reads: it has several causes, a target that can be measured and a solution shipped games already use. For such a request, read the code it touches, then load the gamedev skill before choosing a fix, and use game-verify to prove the result. Plain edits (rename, typo, formatting, config, non-game code) do not need either."
