# Juice and feedback layers

Also called: juice, juiciness, game juice, feedback, screenshake, polish, hit feedback, Juice It or Lose It.

Same rules, eight layers of answer. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/juice-and-feedback-layers/

## Symptoms

- hits feel weak even though the damage numbers are right
- shots and punches land but have no impact
- the game feels like a spreadsheet
- the screen is so busy that players miss bullets

## Use it when

Use it selectively for the actions players repeat most when your aesthetic calls for lively arcade responsiveness. Restrained, tactical, horror, puzzle, and simulation games often feel stronger with little feedback, or with feedback that belongs to the game world. Too much bounce, flash and shake makes the screen hard to read and clashes with the tone.

## Not when

Do not use juice to cover slow, imprecise controls or weak animation; fix control and pose readability first. Skip heavy arcade juice in restrained, tactical, horror, or simulation games where extra bounce and flash clash with tone or hide gameplay telegraphs.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The action itself: recoil, muzzle flash, swing trail and its own sound answer the button before anything is hit.
- The contact point: sparks, chips, dust or a mark, thrown along the surface normal, show where it landed and what the target is made of.
- The target's body: a push, flinch or stagger away from the blow, different by direction and body part, shows how hard it was.
- Damage that stays: scorched, loose or missing parts, smoke or a changed walk show how close the target is to the end, so each hit moves the fight forward.
- The finish: larger than a hit on every channel, and shaped by what the target was (a machine bursts, sparks and drops parts; a body falls).
- The aftermath: debris that lands and settles, smoke that outlives the fire, a mark on the ground.
- Sound: weight, variation and a different sound for hit, heavy hit and finish.
- Camera and time: a kick, shake or brief pause, last and smallest, because it multiplies the layers above and cannot replace them.

## Shipping bar

What a shipped version does that a first working version leaves out: Halo 3 builds the death of its biggest enemy from separate layers: fireballs first, then light beams, then billowing smoke in that enemy's own colours, then sparks and debris, and an effect can also carry lights, sounds and models. A fireball is many copies of a cloud texture that scale up at different times and blend into each other. Fire burns away from its dark parts inwards instead of turning evenly transparent. About 2% of the particles in a 300-spark cloud collide with the world, and seeing those few bounce makes the whole cloud look solid.

Signs of the first-try version, to look for in a render or a run:
- A hit turns the whole target one flat bright colour, so it looks like a paper cut-out
- The finish is one glowing ball and one thin ring that grow and vanish
- Fire and smoke fade out by getting evenly transparent
- A second later nothing is left: no debris, smoke or mark
- The first hit and the last hit before the finish look the same

From [GameFest: How Halo 3's 'Lots And Lots Of Sparks' Got Made](https://www.gamedeveloper.com/game-platforms/gamefest-how-i-halo-3-i-s-lots-and-lots-of-sparks-got-made).

## Targets and checks

Record the same 10-second action clip with each layer off and on. Confirm all layers trigger in the same frame as the hit (frame step the capture). With every layer on, check that a new player can still spot every enemy projectile. Provide and test a reduced-motion setting. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every player action an answer on several channels in the same frame: visual on the actor (flash, squash), on the target (knockback, hit flash), in the world (particles, decals), on the camera (small shake or kick) and in audio. Put each layer behind its own toggle and intensity value. Keep the hit target, projectiles and enemy telegraphs readable with all layers on; cap total shake, and keep large flashes to three per second or fewer. Add an accessibility setting that reduces flashing and shake.

- **Unity:** Group feedback on one component per action (or use a package like Feel by More Mountains) so each layer can be toggled; drive shake with Cinemachine Impulse.
- **Unreal:** Use Gameplay Cues (GAS) or a per-weapon feedback data asset: Niagara system, camera shake class, sound cue and force feedback effect, each optional.
- **Godot:** Put each layer on a child node (GPUParticles2D, AudioStreamPlayer, an AnimationPlayer for flash) and trigger them from one signal on hit.

## Traps

Adding juice to a game whose control is still slow, which makes it look busy and still feel bad. Shaking the screen on every bullet until the player cannot aim. Playing the same sound sample at the same pitch on every hit. Flashing the whole screen white without an option to turn it off, which is an epilepsy and comfort risk.

## In VR

Replace screen shake and full-screen flashes with controller haptics, spatial audio and effects on the object itself; moving the player's view without head motion causes discomfort.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Juice It or Lose It](https://www.gdcvault.com/play/1016487/Juice-It-or-Lose) (Martin Jonasson, Petri Purho, 2012). Builds a breakout clone from flat to juicy one effect at a time, which is exactly the layering this lesson's demo does.
- [The Art of Screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U) (Jan Willem Nijman (Vlambeer), 2013). Nijman adds around thirty small tricks to a shooter live, from bigger bullets to permanence and camera kick, and shows the effect of each.
- [GameFest: How Halo 3's 'Lots And Lots Of Sparks' Got Made](https://www.gamedeveloper.com/game-platforms/gamefest-how-i-halo-3-i-s-lots-and-lots-of-sparks-got-made) (Christian Nutt, Chris Remo, on a talk by Steve Scott (Bungie), 2008). Bungie's lead effects artist Steve Scott takes a big enemy death apart layer by layer, and explains the fade and the spark trick that make fire and debris look solid.
- [Juicy Game Design: Understanding the Impact of Visual Embellishments on Player Experience](https://doi.org/10.1145/3311350.3347171) (Kieran Hicks, Kathrin Gerling, Patrick Dickinson, Vero Vanden Abeele, 2019). Two studies with three games. Added effects raised visual appeal every time, but the feeling of competence only under specific circumstances.
- [Game Feel: A Game Designer's Guide to Virtual Sensation](https://www.routledge.com/Game-Feel-A-Game-Designers-Guide-to-Virtual-Sensation/Swink/p/book/9780123743282) (Steve Swink, 2008, Polish chapter (effects that sell impacts)). Explains polish as the layer that emphasizes interactions without changing the simulation.
- [Understanding Success Criterion 2.3.1: Three Flashes or Below Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) (W3C Web Accessibility Initiative). The accessibility rule behind the flash cap: no more than three flashes in any one second, unless they are small or dim enough.

Shipped games:

- **Move or Die**: Berbece rebuilds the death one layer at a time: animation, stacked impact sounds, paint that stays on the level, particles, screen shake, a shockwave and controller rumble. The loud effects also tell players that someone died elsewhere on the screen. [Game Feel: Why Your Death Animation Sucks](https://www.youtube.com/watch?v=pmSAG51BybY)
- **Balatro**: Dress a new system in a theme people already know, put a hobby project down when the drive goes, and limit a demo by its content instead of its rounds. [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh)
- **Hearthstone**: Pick one physical object as the frame for the whole interface, here a wooden box on a tavern table, and make menus, cards and boards move like parts of it. [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8)
- **GoldenEye 007**: Rare's team spent about a year adding small movements, sounds and reactions, one layer on another, until the game seemed to listen to the player. [Classic Postmortem: GoldenEye 007](https://www.youtube.com/watch?v=Z1Fx18cppZk)
