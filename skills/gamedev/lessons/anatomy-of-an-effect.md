# Anatomy of an effect

Also called: VFX fundamentals, effect timing, anticipation, dissipation, visual hierarchy, primary and secondary elements, VFX readability, spell effects, game VFX principles.

A warning, a peak and a clean exit, drawn so everyone knows whose it is. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/anatomy-of-an-effect/

## Symptoms

- my spell effect looks like a random puff of particles
- you cannot tell what the ability did or where it landed
- the attack has no punch even with lots of particles
- players say they never saw it coming
- fights turn into a colorful mess
- cannot tell my effects from the enemy's
- the effect hangs around too long and hides things
- weak and strong attacks look the same

## Use it when

Use the three beats for anything a player has to read: attacks, spells, heals, pickups, deaths. Give anticipation room when somebody else can react to it. Keep it very short when the player pressed the button and is waiting for the result, or the control feels late. A torch or drifting dust has no climax and needs a steady loop instead.

## Not when

Do not add three beats to looping ambience, interface ticks or footsteps; one short puff is enough. Do not add anticipation that delays the result of the player's own input unless the attack is designed with a wind-up. Do not answer an unreadable effect with more particles or more bloom.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- timing: start and length of each beat, the difference between a hit and a haze
- primary shape: silhouette and size, which say where and how far
- value contrast: what the eye goes to first
- hue and saturation: separation from the level and ownership
- opacity and coverage: what the effect hides behind it
- motion speed and direction: danger or safety, and where it came from
- layer count: flavor against noise
- scale by importance: whether a big moment feels big
- sound: carries the rhythm when the eye is elsewhere
- camera shake and hit stop: weight that particles cannot add

## Targets and checks

Record at 60 fps and step through: name the frame where each beat starts and the frame where the last pixel is gone. View the climax frame in grayscale and check that the primary shape stands out most. Show a one-second clip from a busy fight and ask what happened, where, and whose it was. Run it through a color blindness simulator. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the effect as named layers on one clock, each with a start frame, an end frame, a scale curve and an alpha curve. Group them into anticipation, climax and dissipation. Start the climax as soon as gameplay allows and reach full brightness in its first frames. Mark one primary layer for the anticipation and one for the climax: highest opacity, strongest value contrast, clearest silhouette. Keep secondary layers dimmer, softer and smaller. At 60 fps start from 12 frames of anticipation (24 or more when somebody must dodge it), 6 to 12 of climax and 40 to 60 of dissipation, then tune in the running game. Keep near-white for the flash frames only. Give each owner a hue and also a shape or motion cue. Block out with flat shapes in a crowded scene before adding textures.

- **Unity:** Particle System: one child system per layer, timed with the Main module's Start Delay, Duration and Start Lifetime, shaped with Size over Lifetime and Color over Lifetime. Use VFX Graph for GPU layers.
- **Unreal:** One Niagara System with an emitter per layer. Delay and lifetime live in each emitter's state and spawn modules; scale and color over particle age are curves in Particle Update. Use the Light Renderer for the flash.
- **Godot:** One GPUParticles2D or GPUParticles3D per layer with one_shot on and explosiveness high for bursts, curves on a ParticleProcessMaterial, and an AnimationPlayer or tween that starts each node at its frame.

## Traps

Every layer starts and ends together, so there is no moment. Sparks as bright as the thing they decorate. A basic attack the size of an ultimate. Smoke that lingers over the next threat. Team told apart by color alone. Judging the effect alone on a black background instead of inside a fight.

## In VR

A wind-up that starts outside the view is missed, so give it a positional sound. Keep the climax flash small in the field of view and build near effects from pieces with depth, not one large card.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [VFX as a Game Design Language](https://media.gdcvault.com/GDC+2022/Speaker+Slides/VFXasagamedesignlanguage_Nguyen_An-Tim.pdf) (An-Tim Nguyen, GDC 2022, Slides 17 to 36). What effects say to a player through timing, color, motion and shape, and why there is a limit to how much can be said at once.
- [10 Design Tips from the League of Legends VFX Style Guide](https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips) (VFX Apprentice, 2026, Tips 1, 3, 9 and 10). Riot's rules on primary and secondary elements, value range and timing, summarized by a school founded by a former Riot effects artist.
- [Art Directing VFX for Stylized Games](https://www.youtube.com/watch?v=x30j-PUN1G4) (Bill Kladis, Bryanna Lindsey, Jeremy Mitchell, Shen-Ming Spurgeon, 2017, Minutes 10 to 25 and 40 to 49). Four teams show how they pick shapes, split an effect into layers and fix it with a timing pass.
- [The Elementary Particles](https://www.youtube.com/watch?v=o7wFPkGmWdI) (Mickaelle Ruckert (Arkane Studios), 2018, Minutes 9 to 21). The same building blocks used in Devil May Cry and Dishonored 2, and how each game changed their shape and timing.
- [Visual Effects](https://www.riotgames.com/en/artedu/visual-effects) (Riot Games, art education site). A short statement of the job: satisfying effects that still show what happened and who did it.
- [Making Fluid and Powerful Animations For 'Skullgirls'](https://www.youtube.com/watch?v=Mw0h9WmBlsw) (Mariel Cartwright (Lab Zero Games), 2014, Minute 13 to 15). How few frames an action needs when anticipation, smear and key pose are each clear.
