# Hit sparks and impact frames

Also called: hit effect, impact VFX, hit spark, impact frame, smear frame, hit flash, hit marks, on-hit effect, bullet impact.

A few frames that say where the blow landed, which way, and on what. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hit-sparks-and-impact-frames/

## Symptoms

- hits have no impact
- cannot tell whether the attack connected
- every hit looks the same
- cannot tell a block from a hit
- hit effects cover the enemy and I miss the next attack
- the screen goes white during combos
- sparks come out in a ball whatever the swing direction
- bullet impacts are hard to see
- the hit effect appears inside the enemy

## Use it when

Give every hit that matters a spark: blades, bullets on walls and bodies, blocks and parries. Use a different shape for a clean hit, a blocked one and a weak spot, because the spark is often the fastest way to tell them apart. For damage that ticks several times a second, a full spark per tick turns into a strobe; flash the target faintly instead.

## Not when

Do not use sparks to make up for a target that does not react; its flinch does more. Do not put a full spark on every tick of damage over time or on every pellet. Do not flash a large part of the screen more than three times in a second.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- contact point: whether the hit looks like it touched
- direction and stretch: which way the blow went
- flash size and length: punch against visibility
- streak speed and drag: how sharp the burst feels
- debris and marks: what was hit
- target flash and flinch: who was hit
- size by attack tier: jab against finisher
- hit stop: time to see the spark
- sound: confirms the hit when the eye is busy
- overlap of several sparks: the white blob

## Targets and checks

Capture a hit and step through it: the flash is on the contact frame, note the frame the last streak dies, and check that the enemy's next wind-up is visible. Strike from four sides and confirm the streaks follow the blow. Land a ten-hit combo in a crowd and look for a white blob. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

On each hit, spawn the effect at the contact point, not at the target's origin. At 60 fps use a flash card for 2 to 4 frames, 4 to 8 velocity-aligned streaks for 6 to 12 frames in a cone around the blow, a few debris pieces with gravity for up to half a second, and a brief tint on the struck mesh. Take the direction from the weapon's velocity at contact, remove the part that points into the surface and add a little of the normal; on a block, bounce it off the guard. Tune these starting values in play. Choose color, debris, mark and sound by surface type, and give block, hit and critical different shapes. Randomize roll and size. Merge hits on one target in the same frame into one spark and cap how many live at once.

- **Unity:** Particle System bursts, with the Renderer module in Stretched Billboard mode (Length Scale, Velocity Scale) for streaks. Rotate the effect to the hit normal or swing direction, and tint the struck renderer through its material instance in URP or HDRP, where a MaterialPropertyBlock does not work with the SRP Batcher, or through a MaterialPropertyBlock in the Built-in pipeline.
- **Unreal:** Spawn a Niagara system at the hit result, rotated to the impact normal, with velocity-aligned sprites for streaks. Pick the system from the physical material and drive the tint with a material parameter.
- **Godot:** GPUParticles3D or GPUParticles2D with one_shot and explosiveness 1, ParticleProcessMaterial direction and spread set around the blow, and transform_align set to TRANSFORM_ALIGN_Z_BILLBOARD_Y_TO_VELOCITY (3D) for streaks that face the camera.

## Traps

A round burst that looks the same from every swing. A spark at the middle of the target instead of the point of contact. A jab as loud as a finisher. Smoke or glow still covering the enemy when its next attack starts. Several glowing sparks from one blast stacking into a white blob. A full-screen flash on every hit.

## In VR

Large cards near the face look flat and are uncomfortable. Keep sparks small, use thin mesh streaks, and back each hit with a controller pulse and a positional sound.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Elementary Particles](https://www.youtube.com/watch?v=o7wFPkGmWdI) (Mickaelle Ruckert (Arkane Studios), 2018, Minutes 12 to 14 and 22 to 25). Spark textures that point somewhere, and why the camera changes which shapes you can see.
- [Making Fluid and Powerful Animations For 'Skullgirls'](https://www.youtube.com/watch?v=Mw0h9WmBlsw) (Mariel Cartwright (Lab Zero Games), 2014, Minutes 2 to 7 and 14 to 15). Wind-up, smear, hit pose: how an attack reads in very few frames.
- [The Art of Screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U) (Jan Willem Nijman (Vlambeer), 2013, Minutes 10 to 12). Muzzle flashes, impact effects and hit reactions added one at a time to a plain shooter.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minute 36). The same attack shown with and without its hit flash and other impact feedback.
- [Quake III Arena source: cg_weapons.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_weapons.c) (id Software, 2005, CG_MissileHitWall). A shipped table of what each weapon leaves behind: explosion, mark, size and sound.
- [Renderer module reference (Particle System)](https://docs.unity3d.com/6000.0/Documentation/Manual/PartSysRendererModule.html) (Unity Technologies, 2026, Stretched Billboard). The settings that stretch a particle along its velocity.
- [Xbox Accessibility Guideline 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118) (Microsoft, docs). How often and how large a flash may be before it becomes dangerous.
