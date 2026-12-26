# Characters or units get stuck or act oddly

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Draw the path and the current decision above the unit. A bad path, a good path followed badly and a decision that keeps changing need different fixes.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Challenge and motivation

- one build or unit is used in every match: [Players optimize the fun out](../lessons/optimizing-the-fun-out.md)

## Genres

- I never find the unit I need: [Autobattlers](../lessons/autobattlers.md)

## Story and dialogue

- NPC lines ignore what is happening: [Dynamic dialogue rules](../lessons/dynamic-dialogue-rules.md)

## HUDs and menus

- players walk into walls following the marker: [Objective markers](../lessons/objective-markers.md)

## Characters and figures

- players attack the friendly NPC: [Shape language](../lessons/shape-language.md)

## Math you can see

- mirrored level makes NPCs steer the wrong way: [Cross product](../lessons/cross-product.md)

## Gameplay systems

- killing an NPC breaks the main quest: [Quests and objectives](../lessons/quests-and-objectives.md)
- a unit gets two turns in a row and nobody knows why; the game softlocks when a unit dies during its own turn: [Turn order](../lessons/turn-order.md)
- a unit slips between two walls that touch at the corner; two units end up on the same tile when ordered quickly: [Square and hex grids](../lessons/grid-and-hex-movement.md)
- units can see through walls; the fog never closes again after a unit dies; units on low ground can see up onto the cliff: [Fog of war](../lessons/fog-of-war-and-line-of-sight.md)
- units jostle forever at the destination; some units never arrive and stand at a bridge or doorway; dead units stay in control groups: [Unit selection and orders](../lessons/unit-selection-and-orders.md)

## Architecture

- AI uses different code paths than the player and behaves inconsistently: [Command pattern](../lessons/command-pattern.md)

## Procedural generation

- NPCs keep saying the same lines: [Text and quest grammars](../lessons/text-grammars.md)

## AI and navigation

- units overshoot and orbit their target; groups clump into one point: [Steering behaviors](../lessons/steering-behaviors.md)
- units take ugly zig-zag paths; search explores the whole map: [A* pathfinding](../lessons/pathfinding.md)
- NPC flips between two actions every frame; AI logic is a huge if/else nobody can change; cannot tell why the NPC chose an action: [Behavior trees and utility AI](../lessons/behavior-trees.md)
- npc keeps switching between two actions; npc never does one of its actions: [Utility AI](../lessons/utility-ai.md)
- hundreds of units each running A* stall the frame; units in a big group bunch up and get stuck on each other; a crowd follows one line in single file; units jitter at junctions between path segments: [Flow fields](../lessons/flow-fields.md)
- units jam and push through each other; rts units overlap: [Reciprocal collision avoidance (RVO/ORCA)](../lessons/rvo-crowd-avoidance.md)

## How 3D is drawn

- character can walk up walls or slides off gentle slopes: [Normals](../lessons/normals.md)

## A faster frame

- too many animated characters, enemies or units to draw at the target frame rate: [Draw calls](../lessons/draw-calls.md)
- stat unit shows the gpu near the frame time and i need to know why: [GPU frame captures](../lessons/gpu-frame-captures.md)

## GPU programming

- GPU profiler shows units idle during shadow or depth passes: [Async compute](../lessons/async-compute.md)

## Multiplayer

- a replay plays back correctly at first, then units walk into walls: [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md)

## The first games and machines

- the AI seems to know where my hidden units are: [From tabletop to code](../lessons/tabletop-roots-of-video-games.md)
