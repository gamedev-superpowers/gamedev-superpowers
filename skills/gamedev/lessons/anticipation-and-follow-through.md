# Anticipation and follow-through

Also called: anticipation, follow-through, overlapping action, telegraph.

Before the action, wind up; after it, settle. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/anticipation-and-follow-through/

## Symptoms

- attack comes out of nowhere
- animation stops abruptly

## Use it when

When actions come from nowhere or stop as if they hit concrete. Keep the wind-up of the player’s own moves to a few frames.

## Not when

Player input must react within about 100 ms.

## Targets and checks

Child joints reach peak later than parents; enemies show a readable pose before impact. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Precede actions with a counter-move sized to force (player 2-4 frames, enemy telegraph 12-40 frames at 60 fps). Offset child parts by 2-5 frames each down the chain and let them overshoot and settle.

- **Unity:** Offset child bones with the Animation Rigging Damped Transform, or add secondary keys that peak a few frames after the parent.
- **Unreal:** Use the AnimDynamics or Spring Bone nodes, or RigidBody in the Animation Blueprint, so that loose parts arrive after the body.
- **Godot:** Use SpringBoneSimulator3D for loose parts, or add keys that peak a few frames after the parent in the AnimationPlayer.

## Traps

All parts starting and stopping together. A half-second wind-up on the player's attack. Overshoot on every menu.

## In VR

Hands must follow the controller at once, with no wind-up. Put follow-through in what hangs from them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981). Both principles with film examples.
- [The Animator's Survival Kit](https://en.wikipedia.org/wiki/The_Animator%27s_Survival_Kit) (Richard Williams, 2001). Many practical wind-ups to study.
- [The Illusion of Life](https://the12principles.tumblr.com/) (Cento Lodigiani, 2014). Watch both in a few seconds.

Shipped games:

- **Cuphead**: Play the fight with block art first, lock attack timing while the drawings are rough, make each wind-up change shape, color and perspective, and play 24 fps drawings inside a 60 fps game. [Cuphead's Animation Process and Philosophy](https://www.youtube.com/watch?v=RmGb-jU3uVQ)
