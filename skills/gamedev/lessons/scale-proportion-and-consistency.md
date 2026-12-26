# Scale, proportion and consistency

Also called: metrics, scale, proportion, collision capsule, field of view, texel density, metrics test map.

Real sizes can look wrong through a game camera, so pick your own and keep them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/scale-proportion-and-consistency/

## Symptoms

- character looks like a giant or a toy
- rooms feel cramped through the camera
- player or camera snags in doorways
- assets from different sources look mismatched
- characters are hard to read from a top-down camera

## Use it when

At the start of production, before anyone builds the art; when testers say a character looks like a giant or a child, or a room feels cramped; and when assets from different packs or artists look as if they belong to different games.

## Not when

Do not carry third-person door sizes into a first-person, VR or fixed-camera game without looking. Keep deliberate scale play, such as an oversized boss hall. A table taken from another game is a starting point: consistency inside your game matters more than the numbers in it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Camera distance and height: they change how big everything feels.
- Field of view: a different angle can make the same room feel tight or open.
- World sizes: doors, ceilings, corridors, steps and cover.
- Character proportion: head, hands and held items for reading at distance.
- Collision capsule and camera collision: they decide the narrowest gap that plays well.
- Texel density and bevel width: the cues that give away a mismatched asset.
- Import settings: wrong units enter the project here.

## Targets and checks

Walk the test map with the gameplay camera: the character passes doors without snagging, the camera does not clip at corners, ceilings do not crowd the frame. A script lists meshes whose bounds fall outside the table for their category. Line up random assets under one light and compare texel density and bevel width. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before building, read the player's collision capsule, camera distance, field of view and eye height from the project. Write a metrics table in engine units: player, door, ceiling, hallway, step and cover sizes, plus one texel density and one bevel width per meter. Build a test map with those sizes, judge it through the gameplay camera, then fix camera and metrics before detailing. Check each imported asset against the table and correct scale at import, not by hand in the level. Enlarge held items, heads or hands only if they are unreadable at gameplay distance.

- **Unity:** Physics and lighting expect 1 unit = 1 m. Fix units on the model import (Convert Units) so transforms in the scene stay at 1. Camera Field of view and Physical Camera focal length change how large rooms feel, so settle them with the metrics.
- **Unreal:** The distance unit is 1 cm. Size the capsule, doors and ceilings against the character height, and keep imported meshes at scale 1.
- **Godot:** 1 unit = 1 m, and physics is tuned for that. Set the Camera3D fov early and keep imported scenes at scale 1.

## Traps

Building from real measurements and never looking through the game camera. Changing camera distance or field of view after the rooms are built. Scaling one asset by hand until it feels right, so its texture and bevels no longer match its neighbors. Mixing asset packs without checking units. Enlarging doors but leaving steps, handles and switches behind.

## In VR

Stereo and head tracking expose cheats that a flat screen hides. Start near real size and adjust in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Level Design Book: Metrics](https://book.leveldesignbook.com/process/blockout/metrics) (The Level Design Book). Player and building metrics, why game spaces are exaggerated, the camera's part and building a metrics test map.
- [Why are the doors so big in video games? Some developers explain](https://www.gamesradar.com/why-are-the-doors-so-big-in-video-games-some-developers-explain) (GamesRadar+, article). Developers on camera, field of view, collision capsules and scale drift.
- [UE5: Complete Guide to Player Scale, Environment Dimensions and Creating to Proportions](https://www.worldofleveldesign.com/categories/ue5/guide-to-scale-dimensions-proportions.php) (World of Level Design, guide). Concrete starting sizes for characters, doors and walls in Unreal units.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Character proportions, gear and clothing designed so that each class reads by silhouette.
- [Introduction to 3D](https://docs.godotengine.org/en/stable/tutorials/3d/introduction_to_3d.html) (Godot Engine, docs). The unit convention in Godot and the ruler for measuring in the editor.
- [Preparing your model files for export to Unity](https://docs.unity3d.com/6000.0/Documentation/Manual/models-preparing.html) (Unity Technologies, docs). Unit conversion at import, where scale errors usually start.
- [Units of Measurement in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/units-of-measurement-in-unreal-engine) (Epic Games, docs). The centimeter convention and the other units the engine assumes.
