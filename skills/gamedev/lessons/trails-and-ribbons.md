# Trails and ribbons

Also called: weapon trail, swoosh, slash effect, blade trail, ribbon renderer, trail renderer, motion trail, Catmull-Rom, anim trail.

A strip built from where the blade has been, and how to stop it looking like a hexagon. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/trails-and-ribbons/

## Symptoms

- sword trail looks jagged or polygonal
- trail looks fine in the editor but blocky in the build
- trail texture slides or swims
- trail stretches when the swing slows down
- ribbon twists and pinches
- trail disappears all at once
- a line shoots across the map after a teleport
- slash is invisible from the side
- trail reach does not match the hitbox

## Use it when

Use a trail where the path matters: swings, dashes, fast projectiles, skid marks. It shows reach and direction in one shape. Skip it on slow objects, where it reads as a rag dragged behind. When the trail tells players how far an attack hits, it has to match the hitbox. In first person a long swing trail covers the view, so keep it thin and short.

## Not when

Do not put a trail on slow or constant motion, where it adds clutter and says nothing. Do not spline your way out of a swing that covers half a circle in one frame; sample the animation instead. Do not make a trail longer than the hit it advertises.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- sampling step: how round the arc is, and whether it changes with the frame rate
- lifetime: length of the tail
- width curve: the shape of the tail end
- texture coordinates: still or swimming
- alpha and edge masks: hard strip or soft slash
- facing: visible, edge-on or twisting
- the animation itself: the shape the trail can have
- flat slash card or smear shown for a moment: speed the strip cannot show
- color and brightness: whose attack it is and how strong
- match to the hitbox: whether players can trust it

## Targets and checks

Swing at 30 and at 144 fps, freeze mid-arc and compare: both outlines should be round and reach the same place. Put a checker texture on the strip and watch that squares stay fixed in the world while the tail retracts. Orbit the camera to edge-on. Teleport mid-swing and look for a stray line. Overlay the hitbox. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store trail points as base, tip, birth time and a u coordinate set once from distance traveled. During the swing's active frames sample the blade pose at a fixed step, starting from 1/240 s, whatever the frame rate, or fit a Catmull-Rom spline through the last four points and emit 4 segments per pair. Drop points older than 0.1 to 0.25 s. Narrow the strip toward the outer edge, fade alpha with age, and mask both long edges softly. For projectile trails, offset each point by half the width along cross(direction of travel, direction to camera) and keep the sign consistent. Stop adding points when the swing ends so the strip retracts. Clear it on teleport, respawn and weapon swap. Draw double sided with no depth write.

- **Unity:** Trail Renderer: Time, Min Vertex Distance, width curve, Alignment View, textureMode LineTextureMode.Static so existing points keep their coordinates (Stretch and Tile follow the current length). AddPosition feeds in-between points and Clear() resets. It follows one point, so for a base-to-tip blade strip build a mesh.
- **Unreal:** Niagara Ribbon Renderer with a UV distribution of Tiled From Start Over Ribbon Length and a Ribbon UV Distance attribute. The animation Trail notify spawns a Cascade AnimTrail between two sockets; compare it at your lowest frame rate.
- **Godot:** Trail3D for a line behind a moving node (lifetime, min_section_length, width_curve, pin_uv, tiling_mode; mesh_alignment is billboard by default), or an ImmediateMesh strip for a base-to-tip blade. GPUParticles3D trails with RibbonTrailMesh work in Forward+ and Mobile, not Compatibility.

## Traps

One point per rendered frame, so the arc changes with the frame rate. A texture stretched to the current length, which crawls. A trail that disappears in one frame when the swing stops instead of retracting. Each point picking its own facing, which pinches and twists the strip. A trail that reaches further than the hit does. A teleport or weapon swap that draws a line across the level because the old points were never cleared.

## In VR

The player's own swing can be far faster and messier than an animation, and arrives at the headset's frame rate: smooth the tracked poses with a spline and fade by speed. A camera-facing strip computed for one eye point must be shared by both eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Blade Trails [Effects]](https://www.youtube.com/watch?v=X0GdWg2Q7z8) (Masahiro Sakurai, 2024). Four minutes on the two ways to draw a sword's afterimage and why a literal copy of the swing often fails.
- [The Visual Effects of inFAMOUS: Second Son](https://www.youtube.com/watch?v=o2yFxPY2b1o) (Matt Vainio (Sucker Punch), 2014, Minutes 7 to 12). How smoke ribbons get a stable facing direction and some life from noise in their width.
- [Weapon Trail tessellation issue?](https://forums.unrealengine.com/t/weapon-trail-tessellation-issue/7567) (Epic Developer Community Forums, forum thread). A developer finds out why a trail that was round in the editor turned into straight pieces in the game.
- [The Continuity of Splines](https://www.youtube.com/watch?v=jvPPXbo87ds) (Freya Holmér, 2022, Minute 48). What a Catmull-Rom spline does, shown in motion.
- [Trail Renderer component](https://docs.unity3d.com/6000.0/Documentation/Manual/class-TrailRenderer.html) (Unity Technologies, 2026). The settings every trail system has: point lifetime, spacing, width curve, facing and texture mode.
- [ENiagaraRibbonUVDistributionMode](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Niagara/ENiagaraRibbonUVDistributionMode) (Epic Games, docs). The ways Unreal can lay a texture along a ribbon, stretched or tiled.
- [Trail3D](https://docs.godotengine.org/en/stable/classes/class_trail3d.html) (Godot Engine, docs). Godot's trail node and its lifetime, spacing and tiling settings.
