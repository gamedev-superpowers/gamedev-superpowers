# Figure proportions

Also called: head heights, proportion, canon.

Measure people in heads. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/figure-proportions/

## Symptoms

- body looks wrong
- adult looks like a child

## Use it when

When a body looks wrong or an adult looks like a child, and when you set the proportions of a cast. A portrait of a real person follows the person, not the canon.

## Not when

Realistic portraits follow the individual, not the canon.

## Targets and checks

Measured landmarks fall within 3% of the target unless noted. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set head count by role: baby of 1 year 4, child of 3 years 5, of 5 years 6, of 10 years 7, adult 7.5, hero 8-9, mascot 2-3. Place crotch at 50% height, knees at 25%.

- **Unity:** Humanoid retargeting copies rotations, so a cast with different head counts needs foot and hand IK to stay on the ground and on props.
- **Unreal:** Set up IK Retargeter chains and retarget poses per body type, so that a cast with different head counts keeps feet and hands in place.
- **Godot:** Use a SkeletonProfileHumanoid for retargeting, and add IK for hands and feet when head counts differ between characters.

## Traps

Drawing head first and running out of paper for the feet. Child faces with adult proportions. Hands smaller than the face: a hand covers it from chin to brow.

## In VR

People compare characters with themselves. Check the height at real scale: a hero of 2.2 meters feels like a threat.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Figure Drawing for All It's Worth](https://openlibrary.org/works/OL181332W) (Andrew Loomis, 1943). The proportion charts everyone still uses.
- [Figure Drawing: Design and Invention](https://openlibrary.org/works/OL16945002W) (Michael Hampton, 2009). Proportion combined with gesture.
- [The Practice and Science of Drawing](https://www.gutenberg.org/ebooks/14264) (Harold Speed, 1913). Proportion with a warning about formulas.
