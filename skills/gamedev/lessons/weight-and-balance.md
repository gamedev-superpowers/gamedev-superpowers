# Weight and balance in a pose

Also called: contrapposto, plumb line, center of gravity.

Put the head over the foot that carries the body. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/weight-and-balance/

## Symptoms

- character looks like falling
- stiff standing pose

## Use it when

For idles, key poses and drawings in which a figure looks as if it will fall or stands like a mannequin. Falls, runs and leans break balance on purpose.

## Not when

Falling, running and leaning poses break this intentionally.

## Targets and checks

Projected neck pit falls within the support foot area. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For standing poses keep center of mass over the support polygon. Tilt pelvis and shoulder line in opposite directions by 5-15 degrees; raise the hip on the loaded side.

- **Unity:** Draw the center of mass with Animator.bodyPosition as a gizmo, drop a line to the ground, and see if it lands on the loaded foot.
- **Unreal:** Read the center of mass of the physics asset with GetSkeletalCenterOfMass, draw a debug line to the ground, and see if it lands on the loaded foot.
- **Godot:** Add up bone positions with rough masses in a tool script, drop a line to the ground, and see if it lands on the loaded foot.

## Traps

Shoulders and hips parallel. The plumb line landing in empty space in a "standing" pose. Carrying a heavy box with a straight back.

## In VR

A character that shifts its weight now and then feels present. A perfectly still one at real scale feels like a shop dummy.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Contrapposto](https://en.wikipedia.org/wiki/Contrapposto) (Wikipedia). History and examples from Greece onward.
- [Figure Drawing for All It's Worth](https://openlibrary.org/works/OL181332W) (Andrew Loomis, 1943). Balance and the standing figure.
- [Force: Dynamic Life Drawing](https://openlibrary.org/works/OL8152795W) (Mike Mattesi, 2006). How force travels through a pose.
- [Biomechanics and Motor Control of Human Movement](https://www.kinovea.org/tools/references/2009%20-%20Winter%20-%20Table%204.1%20-%20Anthropometric%20data.pdf) (David A. Winter, 2009, Table 4.1). How much each part of a body weighs, and where each part balances. The demo uses these numbers.
  - Verified fact: The trunk is 49.7% of the weight of a body, a thigh 10% and a lower leg with its foot 6.1%.
