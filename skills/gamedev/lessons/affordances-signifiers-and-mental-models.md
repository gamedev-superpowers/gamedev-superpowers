# Affordances and signifiers

Also called: affordance, signifier, mental model, signposting, readability, interactable, discoverability, yellow paint, convention, conceptual model, wayfinding.

Players guess what works before they touch it. Help them guess right. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/affordances-signifiers-and-mental-models/

## Symptoms

- players walk past the thing they need
- players try to interact with scenery
- playtesters ask which doors open
- players never discover that a move works on an object
- players only find things through the button prompt

## Use it when

Use it when building anything the player can touch, climb, break or open, when testers walk past what they need or hammer on scenery, and before writing tutorial text that an object could explain by its look. In hidden-object and secret hunting, hiding the clue is the game.

## Not when

Don't mark every usable thing in a game whose point is finding hidden ones, and don't add glows or icons where shape and convention already read. Don't let color alone carry the difference.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- signifier: shape, material, color, motion and sound that announce the use
- convention: what players bring from life and from other games
- consistency: whether the promise holds every time
- placement and sightline: whether the cue is on screen when the player decides
- feedback on attempt: what happens when the guess is wrong
- prompt or text: the fallback when the object cannot say it

## Targets and checks

Show a screenshot from the player's camera to someone who hasn't played and have them mark what they could use, climb or break; fix both false hits and misses. Script a pass over the level that asserts every object with a signifier answers its verb, and repeat the screenshot test in grayscale.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List each player verb and each object class it applies to. Give every class one signifier (silhouette, material, color accent, idle motion or sound) that appears on all of its members and nothing else, readable from the distance at which the player decides. Make every object carrying it respond to the verb, even if only to say why not. Follow genre and platform conventions unless breaking one is worth teaching.

- **Unity:** Put the interaction component and its signifier material on a prefab so that Prefab Variants inherit both, and add a test that flags an object with one and not the other.
- **Unreal:** Define the interaction as a Blueprint Interface; for a focus outline, enable Render Custom Depth on the mesh and draw the outline in a post-process material.
- **Godot:** Put interactable scenes in a group, and show focus with GeometryInstance3D.material_overlay, which draws a material over the whole mesh.

## Traps

Decoration wearing the interactive look, or a usable object that looks like decoration. A rule that works once, such as a cracked wall that breaks only in one cutscene. A button prompt as the only clue, visible when you already stand next to the thing. Color as the only difference, which some players cannot see. Text that explains what a shape could have shown.

## In VR

Hands raise expectations that screens don't: what looks graspable will be grabbed, pulled and thrown. Put handles where hands should go, answer every grab, and show the grab point before contact.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Signifiers, not affordances](https://jnd.org/signifiers-not-affordances/) (Don Norman, 2008). Short essay: where the two words come from and why the perceivable clue is what a designer has to provide.
- [Affordance, Conventions and Design (Part 2)](https://jnd.org/affordance-conventions-and-design-part-2/) (Don Norman, 1999). Separates real from perceived affordances and shows how much screen design rests on learned conventions.
- [Mental Models and User Experience Design](https://www.nngroup.com/articles/mental-models/) (Nielsen Norman Group, 2024). What a mental model is, where it comes from, and how a wrong one derails someone.
- [Living On The Edge: DICE's Owen O'Brien Speaks](https://www.gamedeveloper.com/design/living-on-the-edge-dice-s-owen-o-brien-speaks) (Christian Nutt, 2008). Why Mirror's Edge turns usable objects red, how the first static version felt contrived, and what the dynamic version tunes.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Silhouette, value and color designed so players identify class and threat at a glance.
- [Formal Abstract Design Tools](https://www.gamedeveloper.com/design/formal-abstract-design-tools) (Doug Church, 1999). Why a consistent world lets players form plans and understand failure.
- [XBOX Accessibility Guideline 103](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues) (Microsoft). Give important cues a second channel, so that color alone never carries them.
- [Overheard@GDC: Seeing red in Mirror's Edge](https://www.engadget.com/2010-08-17-overheard-gdc-mirrors-edges-odd-go-here-color.html) (Alexander Sliwinski, 2010). A level designer on the game on why red is an odd color for 'go here', and why it stayed.
- [The Design of Everyday Things, Revised ed.](https://en.wikipedia.org/wiki/The_Design_of_Everyday_Things) (Don Norman, 2013, Affordances, signifiers and conceptual models). The full account of affordances, signifiers and the model a user builds, worked through everyday objects.

Shipped games:

- **Manifold Garden**: Give each outdoor space a layout recognizable at a glance, so its repeated copies act as a map, shape architecture so it shows how it is used, and put windows where hallways turn. [Manifold Garden: Level Design in Impossible Geometry](https://www.youtube.com/watch?v=ed2zmmcEryw)
