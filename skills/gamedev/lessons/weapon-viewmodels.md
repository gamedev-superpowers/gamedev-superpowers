# First-person weapons

Also called: viewmodel, view model, weapon FOV, viewmodel_fov, weapon clipping, gun through wall, weapon sway, weapon bob, view bob, first person rendering, tracer origin, combat corridor.

The gun on your screen is a stage prop with camera rules of its own. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/weapon-viewmodels/

## Symptoms

- my gun clips through walls
- the weapon looks stretched at a high FOV
- the gun looks pasted on top of the game
- the weapon glows in dark rooms
- shots do not go where the gun points
- muzzle flash and tracers are not on the barrel
- the weapon feels glued to the screen
- weapon bob makes me motion sick
- my shadow is holding no gun
- the gun covers the enemy

## Use it when

Any first-person game where the player holds something: guns, swords, torches, a map. In VR the hands are real objects in the world, so none of the tricks apply. A third-person camera needs no second field of view. If your game has hands that press on walls or a body you look down at, those parts have to stay in world space.

## Not when

No viewmodel pass in third person or VR. Do not cure clipping by shrinking the near plane to almost nothing. Where hands must touch the world, as in climbing or a full visible body, blend those parts back to world space.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- viewmodel field of view: size and stretch of gun and hands
- gun position offset: how much of the screen it covers
- draw-on-top method (pass, scale, pulling the gun back): clipping and shadows
- near clip plane: how close geometry comes before it is cut
- player capsule radius: how close a wall can get
- sway rate and limit: weight against floating
- bob size and rate: sense of walking against nausea
- landing and jump offsets: how hard the ground feels
- lights and received shadows: whether the gun belongs to the room
- shot origin: whether the crosshair tells the truth
- tracer and flash placement: whether the barrel looks like the source

## Shipping bar

What a shipped version does that a first working version leaves out: The first-person meshes receive the scene's shadows and shadow themselves, and a separate world-space body casts the player's shadow and shows in reflections.

Signs of the first-try version, to look for in a render or a run:
- The gun is lit the same in a cellar and in the sun
- No gun in the player's shadow
- The barrel disappears into a wall

From [First Person Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering).

## Targets and checks

Walk into a wall, a corner and an enemy while looking up, down and sideways: no part of the weapon disappears. Change world FOV from minimum to maximum: the weapon keeps the same outline on screen. Stand in shade and in sun: the weapon darkens and brightens with the room. Shoot a wall from 1 m and 30 m: holes are under the crosshair and tracers leave the barrel. Turn bob and sway off and confirm nothing else changes. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Draw the first-person arms and weapon as a viewmodel with its own field of view, set to the value the model was animated for and unchanged by the player's world FOV. Keep world geometry from covering it: a separate pass with its own depth, or a scale toward the camera that stays inside the player capsule. Light it with the world's lights, let it receive world shadows and cast the player's shadow from a full body in the world. Add idle drift, bob driven by distance walked, sway that eases toward the view direction, computed in camera axes (Source uses a rate of 5 per second; our own start for the limit is 3 cm), and a landing dip. None of them may move the camera or the shot. Cast shots from the camera and start tracers at the muzzle, converted from viewmodel FOV to world FOV.

- **Unity:** In URP put the viewmodel on its own layer, take that layer out of the renderer's default layer masks and draw it with a Render Objects renderer feature: its Camera override sets another Field Of View, and its Depth override controls how it tests against the world. Check how shadows reach the layer.
- **Unreal:** Set First Person Primitive Type to First Person on arms and weapon, enable First Person Field Of View and First Person Scale on the camera, and add a World Space Representation mesh to cast the shadow. r.FirstPerson.SelfShadow turns on self shadowing. Both kinds of shadow need Allow Static Lighting off and do not work in the mobile or forward renderer; the one on the ground also needs Virtual Shadow Maps or ray-traced shadows.
- **Godot:** In the viewmodel's StandardMaterial3D turn on use_fov_override with fov_override, and use_z_clip_scale with z_clip_scale to pull it toward the camera. Shader materials need the same in the shader, or render the gun in a SubViewport with its own Camera3D.

## Traps

One field of view for world and gun. Pushing the near plane almost to zero to stop clipping. A second camera that skips the world's lights and shadows, so the gun glows in a dark room. Sway or bob that moves the aim. Sway computed in world axes and added in camera axes, so it points the wrong way once you face another direction. A muzzle flash placed with the wrong lens, floating beside the barrel. A projectile born at the visible muzzle on the far side of a wall. No switch for bob and sway.

## In VR

No second field of view and no draw-on-top: the hands are objects at true scale, and drawing them over a wall breaks depth. Stop or fade the weapon at the wall and fire from the visible barrel.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Art of Destiny's First-Person Animation](https://www.youtube.com/watch?v=CXFLu8cityA) (David Helsby (Bungie), 2015, 15:11 the combat corridor, 41:56 the two fields of view). How a studio framed its weapons, kept the middle of the screen clear and locked their lens.
- [First Person Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering) (Epic Games, 2025). The shrink-toward-the-camera method explained, with what it does to shadows and reflections.
- [Quake III Arena source: cg_weapons.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_weapons.c) (id Software, 2005, CG_CalculateWeaponPosition and CG_AddViewWeapon). Bob, landing dip, idle drift and a depth trick in a few short functions.
- [g_weapon.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_weapon.c) (id Software, 2005, CalcMuzzlePoint). The shot's starting point is set from the eye, in five lines.
- [Source SDK 2013: baseviewmodel_shared.cpp](https://raw.githubusercontent.com/ValveSoftware/source-sdk-2013/master/src/game/shared/baseviewmodel_shared.cpp) (Valve, 2013, CalcViewModelLag). Sway that catches up faster the further the gun has fallen behind, so a fast turn does not make it pop.
- [Source SDK 2013: view.cpp](https://raw.githubusercontent.com/ValveSoftware/source-sdk-2013/master/src/game/client/view.cpp) (Valve, 2013). The separate viewmodel field of view and its default.
- [BaseMaterial3D](https://docs.godotengine.org/en/stable/classes/class_basematerial3d.html) (Godot Engine contributors, 2025, use_fov_override and use_z_clip_scale). The two material switches that give a viewmodel its own lens and keep it out of walls.
- [Render Objects Renderer Feature reference](https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/renderer-features/renderer-feature-render-objects.html) (Unity Technologies, 2025, Camera). Where URP lets one layer use another field of view.
- [Xbox Accessibility Guideline 117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) (Microsoft, 2023). Why weapon sway and camera bobbing need a way to be turned down.
