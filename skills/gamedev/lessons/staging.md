# Staging

Also called: staging, attention, motion hierarchy.

One idea at a time, seen from the best angle. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/staging/

## Symptoms

- players miss important events
- too much going on

## Use it when

When players miss an event that happened in front of them, in cutscenes, boss intros and busy interfaces. Chaos can be the message in a big battle.

## Not when

Crowd chaos may be the message in battle scenes.

## Targets and checks

Motion energy map peaks at the intended element during the beat. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

At each beat allow one primary motion. Reduce ambient motion amplitude by 50%+ within 300 ms before and during it. Present actions in clear silhouette to the camera.

- **Unity:** Lower the weight of ambient animation layers and particle rates around the event with one Timeline signal, then bring them back.
- **Unreal:** Lower ambient animation and Niagara spawn rates around the event from one Sequencer track, then bring them back.
- **Godot:** Lower ambient animation speed and particle amount_ratio around the event from one AnimationPlayer track, then bring them back.

## Traps

Three animated banners on one page. Important action hidden behind the character's back. Effects that cover the thing they celebrate.

## In VR

The player may look the other way. Wait until the event is in view, or call them with a sound from its direction.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981). Staging defined by the people who named it.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). Staging in still frames.
- [League of Legends VFX Style Guide](https://web.archive.org/web/20220215003607/https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf) (Riot Games, 2017). Keeping the important effect readable in a crowd.
- [Motion Onset Captures Attention](https://doi.org/10.1111/1467-9280.01458) (Richard A. Abrams, Shawn E. Christ, 2003). Three experiments on what part of a movement draws the eye.
  - Verified fact: The start of a movement captures attention. Movement as such does not do so automatically, and people are fairly insensitive to one that goes on.
