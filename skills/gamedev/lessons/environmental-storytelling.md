# Environmental storytelling

Also called: environmental storytelling, set dressing, vignette, mise-en-scene, embedded narrative, show don't tell, graffiti, decals, world building.

A room that tells you what happened before you got there. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/environmental-storytelling/

## Symptoms

- levels feel empty and lifeless
- players do not care about the world
- story only happens in cutscenes and text logs
- props look randomly placed
- players cannot tell what happened in a room
- too much exposition dialogue
- world feels like a movie set

## Use it when

Use it for backstory, mood, warnings and the fate of people the player never meets, in any game where the player has time to look. It suits small teams: a few props placed with intent cost less than a cutscene. Do not use it alone for a fact the player must have, or in a space they cross at full speed under fire.

## Not when

Do not scatter set dressing and call it story. Do not put information needed to progress only in the environment. Do not stage actions the player's verbs cannot produce as if they were happening now. Do not generate scenes from random props: place or template the chain of cause and effect.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The event chosen: a scene tied to the premise says more than a generic one
- Chain of traces: cause and effect the player can reconstruct
- Sightlines and light: whether the clue is seen at all
- Pace of the space: a quiet moment to look, or combat that runs past it
- Contrast: one object that does not belong
- Persistence: whether the player's own actions stay visible
- A line of dialogue or a log: a second route for what must not be missed

## Shipping bar

What a shipped version does that a first working version leaves out: Each scene draws on the premise and shows a chain of cause and effect the player can reconstruct without being told. Elements mean something on their own as well as together, nothing on show contradicts what the player can do, and the player's own marks persist and add to the history.

Signs of the first-try version, to look for in a render or a run:
- Props spread evenly with no order that points to an event
- Corpses or debris posed as decoration with no tie to the premise
- The meaning is only in a text log placed next to the scene
- A depicted action that the player can never perform
- Decals and broken objects vanish when the player looks away

From [What Happened Here? Environmental Storytelling](http://www.worch.com/files/gdc/What_Happened_Here_Web_Notes_Small.pdf).

## Targets and checks

Show the space to three people who have not read the design, with text logs and dialogue off, and ask what happened: most should state the intended event. Walk in from each entrance: the first clue must be visible without turning around. Search the level for the same vignette twice. Leave and return: the player's own marks must still be there.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each story space write one sentence stating what happened there and who it happened to, drawn from the game's premise. Build it as cause and effect: a cause, a visible chain of traces in the order the player will meet them, and an outcome. Use props that each carry a meaning on their own, one out-of-place object that provokes the question, and light and sightlines that put the first clue in view from the entrance. Keep required information out of the scene or repeat it elsewhere. Depict only actions the game's systems allow or clearly place in the past. Where the player acts on the world, keep decals, broken objects and bodies so the space also records their history, within a stated budget.

- **Unity:** Build each vignette as a prefab and use Prefab Variants for changes. Stains, writing and scorch marks: the URP Decal Projector, after adding the Decal Renderer Feature; it does not project onto transparent surfaces.
- **Unreal:** Place stains and writing with Decal Actors. Package a room or vignette as a Level Instance to reuse it; every instance shares the source, so vary with overrides.
- **Godot:** Save each vignette as a scene and instance it. The Decal node draws stains and writing in the Forward+ and Mobile renderers, not in Compatibility, and Mobile limits how many can touch one mesh.

## Traps

Scattering skeletons and junk that do not point to any event. Explaining the scene with a note beside it, which turns the room into decoration for the note. Using the same vignette in three places. Showing actions the game's rules forbid. Hiding the only clue to a puzzle in set dressing. Removing the player's own traces the moment they look away, when those are part of the story too.

## In VR

Players lean in and inspect. Model both sides of props, keep writing large enough to read in the headset, and expect objects to be picked up and turned over.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [What Happened Here? Environmental Storytelling](http://www.worch.com/files/gdc/What_Happened_Here_Web_Notes_Small.pdf) (Matthias Worch, Harvey Smith, 2010). A definition, what the technique does for the player, ways to build a scene and the trap of showing what the player cannot do.
- [Environmental Storytelling: Creating Immersive 3D Worlds Using Lessons Learned from the Theme Park Industry](https://www.gamedeveloper.com/design/environmental-storytelling-creating-immersive-3d-worlds-using-lessons-learned-from-the-theme-park-industry) (Don Carson, 2000). A theme park designer on making a visitor understand where they are and what their part is.
- [Game Design as Narrative Architecture](http://web.archive.org/web/20201028223402/http://web.mit.edu/~21fms/People/henry3/games&narrative.html) (Henry Jenkins, 2004). Four ways a space can carry story, of which staged clues are one.
- [Left 4 Dead's Graffiti Is So Memorable Because It Was Made By People—A Whole Lot Of People](https://aftermath.site/left-4-dead-graffiti-valve-interview/) (Nathan Grayson, 2026). Jay Pinkerton on how the wall writing was collected.
- [How Gone Home's design constraints lead to a powerful story](https://www.gamedeveloper.com/design/how-i-gone-home-i-s-design-constraints-lead-to-a-powerful-story) (Leigh Alexander, 2013). A small team chose a single house and a family that had just moved in, and let the objects carry the story.
- [Level Design in a Day: The Level Design of Gone Home](https://gdcvault.com/play/1022112/Level-Design-in-a-Day) (Steve Gaynor, Kate Craig, 2015). Two of its makers on the layout of that house.

Shipped games:

- **Outer Wilds**: Show the big hooks as physical events, let players fetch text when they want it, offer direction only to those who ask, and keep a log of what each clue proves for certain. [Sparking Curiosity-Driven Exploration Through Narrative in 'Outer Wilds'](https://www.youtube.com/watch?v=QaGu9tGCNbI)
- **Night in the Woods**: Give minor characters running stories that move on whether the player listens, let players miss them, and give the writer a plain text script that needs little programming. [Nuke Possum Springs: A Night in the Woods Design Postmortem](https://www.youtube.com/watch?v=Xzhe45Q8780)
