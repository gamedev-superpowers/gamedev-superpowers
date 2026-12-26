# Designed randomness

Also called: seed, shuffle bag, chunk-based generation, hand-authored chunks, procedural level generation, roguelike level design, daily seed.

A seed picks between pieces you designed, not between raw tiles. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/designed-randomness/

## Symptoms

- every level feels random but unfair
- some generated levels are impossible to finish
- players see the same room again and again
- i cannot reproduce a bug a player saw in a random level
- procedural levels look like noise, not design

## Use it when

Use it whenever a generator must make something players will judge as fair: platformer and roguelike levels, encounter lists, loot tables, quest chains. Use pure per-element randomness only where any value is acceptable, such as grass tufts, cloud shapes or the color of a pebble. Use a fixed seed whenever you need to reproduce a result: bug reports, daily challenges, replays, multiplayer worlds that must match on every machine.

## Not when

Do not build a chunk library for content that players never judge as fair or unfair, such as ambient decoration; per-element randomness is cheaper there. Do not generate at all when the game has a handful of levels players will master: hand-made levels are better than any generator for that.

## Targets and checks

Generate 10,000 seeds headless and count failures of the reachability check (target: 0 shipped, all rerolled and logged). Generate the same seed twice and diff the results (target: identical). Log chunk frequency over 1,000 levels and check no chunk appears twice in a row more often than the bag allows. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate levels from authored chunks, not per-tile rolls. Seed one PRNG per level (seed = hash(worldSeed, levelIndex)) and never call the global Math.random/Random. Draw chunks from a shuffle bag; enforce sequencing rules (max one hard chunk in a row, a flat chunk after every gap) by taking the next allowed chunk from the bag, and refill the bag when none is allowed, or the loop never ends. Validate every generated level with a reachability check that uses the player's real jump arc (max gap 4 tiles, max rise 2 tiles here) and reroll with the next seed if it fails, logging the seed. Debug view: seed, chunk ids in order, impossible jumps found, and a button to regenerate the same seed.

- **Unity:** Use Unity.Mathematics.Random or your own small generator created from the seed (System.Random may give other numbers after a .NET update, which breaks old seeds), never UnityEngine.Random's shared state (other systems draw from it). Store chunks as prefabs or ScriptableObjects with entry and exit heights, and run a reachability check in an editor test over 1,000 seeds.
- **Unreal:** Use FRandomStream seeded per level. Chunks can be Level Instances or Packed Level Actors placed by a subsystem; the PCG Framework can do the placement with a seeded graph. Run an automation test that builds many seeds and checks reachability.
- **Godot:** Create a RandomNumberGenerator, set its seed, and pass it to every function that rolls. Godot may change its algorithm between versions, so write your own generator if seeds must survive an engine update. Store chunks as PackedScenes with metadata for entry and exit, and instance them in order under one parent node.

## Traps

Calling the global random function, so anything else that draws a number (a particle, a sound) changes the level and the seed no longer reproduces it. Rolling per tile and then patching the result with special cases until the generator is a pile of fixes; move the randomness up to chunks instead. Using a plain random pick instead of a shuffle bag, so players see the same chunk three times in a row. Never checking playability, so one seed in a thousand ships with an impossible jump. Too few chunks, so players soon recognize every one.

## In VR

Seeds matter in VR too, but chunk boundaries must also respect comfort: no chunk sequence should force a sudden drop or a fast turn the player did not choose. Add comfort rules (no drop over a set height, no forced rotation) to the sequencing step.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Practical Procedural Generation for Everyone](https://www.gdcvault.com/play/1024213/Practical-Procedural-Generation-for) (Kate Compton, 2017). A tour of generators as authored possibility spaces: what to make by hand, what to leave to chance and how to judge the output.
- [So you want to build a generator…](https://galaxykate0.tumblr.com/post/139774965871/so-you-want-to-build-a-generator) (Kate Compton, 2016). Start from examples of what you want, list the parts and constraints, then pick a method. The best short guide to designing a generator rather than coding one.
- [Spelunky Generator Lessons](https://tinysubversions.com/spelunkyGen/) (Darius Kazemi, 2013). An interactive walk through Spelunky's level code: the room path, the hand-made room templates and the random tweaks on top.
- [Procedural Content Generation in Games](https://pcgbook.com/) (Noor Shaker, Julian Togelius, Mark J. Nelson, 2016). The textbook: chapter 1 frames generators by what they guarantee, chapter 3 covers constructive generation with chunks.

Shipped games:

- **Dead Cells**: The world layout is fixed by hand, rooms are designed by hand for each biome, and a graph per biome sets the length, the special rooms and how maze-like it is. The first generator tried random rooms for each node until one fit; the final one looks only at rooms whose exits line up. The number of monsters follows the length of the combat rooms. [Building the Level Design of a procedurally generated Metroidvania: a hybrid approach.](https://www.gamedeveloper.com/design/building-the-level-design-of-a-procedurally-generated-metroidvania-a-hybrid-approach-)
- **Darkest Dungeon II**: Cut the world into small tiles that rotate and mirror, ban turns the camera cannot follow, and give artists a tool that shows how often each tile will appear. [Evolving Worlds from Chaos: The Art-Led Approach of 'Darkest Dungeon 2's' Procedural Generation](https://www.youtube.com/watch?v=9j3I3owY8a8)
