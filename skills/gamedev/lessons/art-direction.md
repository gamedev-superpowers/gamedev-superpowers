# Art direction

Also called: art direction, style guide, pillars, key art.

Writing the rules, so that ten people make one picture. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/art-direction/

## Symptoms

- how do I keep art consistent
- directing artists

## Use it when

As soon as more than one person, pack or tool makes assets. Do not write a rule that nobody has broken.

## Not when

Do not add rules that no asset has violated.

## Targets and checks

Every rejection cites a rule; contact sheet shows no outlier in value, chroma, edge or detail. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write: 3 pillars, 1 key image, rules per parameter with numeric ranges, 3+ negative examples. Review assets on a contact sheet at final size and lighting.

- **Unity:** Build one review scene with the final light and camera that shows all assets side by side, and look at every new one there.
- **Unreal:** Build one review level with the final light and camera that shows all assets side by side, and look at every new one there.
- **Godot:** Build one review scene with the final Environment and camera that shows all assets side by side, and look at every new one there.

## Traps

Pillars so vague that they fit everything ("epic, fun, unique"). A style guide nobody opens. Approving things one at a time on a white background.

## In VR

Hold the review in the headset. A lineup that matches on a monitor can fall apart in scale and texture sharpness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve). A public style guide, precise enough to follow.
- [The Art of 'Overwatch': Evolving a Legacy](https://gdcvault.com/play/1024268/) (Bill Petras and Arnold Tsang, 2017). How a look is found and defended.
- [The Art of Firewatch](https://gdcvault.com/play/1023707/The-Art-of) (Jane Ng). From a 2D style to a 3D world.
- [Art Direction Bootcamp: Building Worlds Through Shape Language](https://www.gdcvault.com/play/1025897) (Patrick Faulwetter, GDC 2019). Shapes as rules for a world.

Shipped games:

- **Darkest Dungeon**: Write a creative direction that does not depend on taste, then test art, camera, voice, features and trailers against it and cut what it does not need. [A Torch in the Dark: Using Creative Direction to Light The Darkest Dungeon](https://www.youtube.com/watch?v=k4ETK1C1KNs)
- **Hearthstone**: Pick one physical object as the frame for the whole interface, here a wooden box on a tavern table, and make menus, cards and boards move like parts of it. [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8)
- **Mirror's Edge Catalyst**: Agree on a few keywords and concrete references, strip detail until only what has a purpose remains, settle the big shapes while the level is simple, and let color point the way. [Mirror's Edge Catalyst: Evolving and Creating a Style](https://www.youtube.com/watch?v=0N2-6ZTl5bs)
- **Sea of Thieves**: Write a few art rules early (painted surfaces without fine noise, a world that never stops moving, nothing that looks new) and hold every new material and object against them. [Visual Adventures on Sea of Thieves](https://www.youtube.com/watch?v=BzppoQTG3m0)
- **Darkest Dungeon II**: Cut the world into small tiles that rotate and mirror, ban turns the camera cannot follow, and give artists a tool that shows how often each tile will appear. [Evolving Worlds from Chaos: The Art-Led Approach of 'Darkest Dungeon 2's' Procedural Generation](https://www.youtube.com/watch?v=9j3I3owY8a8)
