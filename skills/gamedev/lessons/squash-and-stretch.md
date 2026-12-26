# Squash and stretch

Also called: stretch animation, 12 principles of animation, jump squash, elasticity, cartoon animation, volume preservation, jelly scale, bouncy animation, impact deformation, animation principles, morph target squash, squash, stretch.

Change the shape to show speed and impact. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/squash-and-stretch/

## Symptoms

- landings feel stiff
- fast objects look static
- characters feel rigid
- ball looks stiff
- landing has no impact

## Use it when

Use it on characters, balls, slimes, pickups and buttons. Use small amounts, around 5%, on realistic characters. Leave it off anything meant to feel hard, such as metal crates or stone, because the stiffness is the message there.

## Not when

Don't use it on things meant to feel hard (metal, stone), on realistic characters beyond about 5%, or on objects the player holds in VR. In pixel art with integer scaling, non-integer scales blur and shimmer, so use hand-drawn frames or smear frames. Don't scale the collider to get the effect.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Squash on the first frame of contact: shows weight and softness.
- Landing pose and recovery frames: a body that absorbs the fall with its knees, needed for realistic characters.
- Fall speed: a slow fall gives the landing nothing to react to.
- Contact cues: dust, sound and a small camera dip on the same frame.
- Trails or smear frames: make a fast object read as fast without changing its shape.

## Targets and checks

Assert that volume is preserved at every frame of the animation: x*y within 0.98-1.02 in 2D, x*y*z in 3D. Assert the collider bounds are identical before and after the squash, that the feet stay on the ground (foot y equals ground y +/- 0.5 px at maximum squash), and that the scale returns to 1 within about 0.15 s. Take screenshots at the maximum stretch and squash and compare with the effect off. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Scale the artwork, never the collider. Stretch along the direction of travel up to 1.3 at top speed, flatten it to 0.7 at touchdown and recover over about 0.15 s. In 2D, give the other axis one divided by the stretch. In 3D, give the other two axes one divided by its square root. Put the pivot at the feet.

- **Unity:** Scale a child visual (pivot at the feet), never the collider root. Keep x·y·z ≈ 1 to preserve volume.
- **Unreal:** Scale a visual-only component, or use a squash bone/morph target; World Position Offset in the material for cheap squash.
- **Godot:** Tween the `scale` of a visual child node; Sprite2D offset so the pivot is at the feet.

## Traps

Scaling the object that holds the collider, so the character falls through the floor or gets stuck in it. Leaving the pivot in the center, which lifts the feet off the ground on every squash. Starting the squash a few frames after contact, when the eye expects it at once. Stretching the face and the text along with the body. Scaling only one axis. Squash that lasts too long after contact.

## In VR

Avoid deforming objects the player holds: it breaks the match between hand and object. On enemies and props it works, but keep it subtle since stereo makes the deformation obvious.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, Principle 1: Squash and Stretch). Where the principle comes from: volume is preserved while the shape deforms with speed and impact.
- [Principles of traditional animation applied to 3D computer animation](https://doi.org/10.1145/37402.37407) (John Lasseter, 1987). Shows how the 12 principles carry over to computer animation, with Luxo Jr. examples.
- [Juice It or Lose It](https://www.youtube.com/watch?v=Fy0aCDmgnxg) (Martin Jonasson, Petri Purho, 2012). Squash and stretch applied procedurally to game objects with tweens.
- [The Animator's Survival Kit](https://en.wikipedia.org/wiki/The_Animator%27s_Survival_Kit) (Richard Williams, 2001, Timing, spacing and squash and stretch). Practical timing and spacing for bounces and impacts.
- [Twelve basic principles of animation](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation) (Wikipedia). All twelve in brief.
