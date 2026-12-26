# Creative constraints

Also called: game jam, limitations breed creativity, one button game, Ludum Dare, Global Game Jam, 48 hour jam, design constraints, creative limits, constraint-based design, jam theme, blank page problem.

Tight limits spark original mechanics. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/creative-constraints/

## Symptoms

- Blank-page paralysis
- Scope explodes before a prototype exists
- Pitch doc keeps growing without playable code

## Use it when

At the start of a new project, during game jams, whenever scope creeps out of control, or when a team feels stuck debating too many possibilities.

## Not when

Don't impose tight constraints on a project that already has a defined scope, a working core loop or a team in production; there they just block features people need. They fit the start of a project or a jam. If a request clearly breaks the constraints in the brief, say so and ask which one wins instead of silently dropping either. Vague limits ('make it cozy') cannot be checked, so don't use them.

## Targets and checks

Write the constraints as a numbered list at the top of the brief, each one countable (for example at most 2 input actions, 4 palette colors, 1 screen). Add a check that counts them: the number of actions in the input map, and the number of unique colors in a screenshot. Prototype at least 3 different mechanics inside the box. In a playtest, ask 3 new players to describe the core verb in one sentence after 2 minutes of play; at least 2 should get it right. You cannot play the part of a new player. Prepare the build and the questions, and ask the person you work for to run the test.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick 2–3 hard constraints before opening the engine (for example: max 2 inputs, 4 colors, 1 core verb, 10-second loop, 1 screen), write them at the top of the project brief, refuse any feature that breaks a constraint during the prototype week, and test at least three distinct mechanics inside that same box before loosening a single limit.

- **Unity:** Start a throwaway scene using ProBuilder primitives and a single InputAction asset; avoid importing art packs during prototype week.
- **Unreal:** Use a blank Blueprint level with Modeling Mode primitives and Enhanced Input restricted to 1–2 actions.
- **Godot:** Create a minimal scene with CSGBox3D or ColorRect nodes and map only the constrained actions in InputMap.

## Traps

Treating constraints as punishment instead of a lens. Adding "just one more button" or "one more system" on day two until the constraint disappears. Picking vague limits ("make it feel cozy") instead of concrete, testable ones ("no combat verbs, 3-minute day cycle").

## In VR

VR constraints are especially productive: restricting locomotion to a single room-scale space or one hand gesture avoids motion sickness and clarifies interaction.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Exploring PICO-8 and what makes a design space 'cozy'](https://www.gamedeveloper.com/design/exploring-pico-8-and-what-makes-a-design-space-cozy-) (Alissa McAloon, 2018). A short read with the full talk by PICO-8's maker: how few colors and little space take the fear and the endless choices out of starting.
- [Creativity and Innovation Under Constraints: A Cross-Disciplinary Integrative Review](https://doi.org/10.1177/0149206318805832) (Oguz A. Acar, Murat Tarakci, Daan van Knippenberg, 2019, Synthesis & inverted-U framework). Empirical evidence across 145 studies explaining why bounded constraints boost originality.
- [Racing the Beam: The Atari Video Computer System](https://mitpress.mit.edu/9780262012577/racing-the-beam/) (Nick Montfort, Ian Bogost, 2009, Chapters 2–4). Shows how extreme Atari 2600 hardware limits gave birth to foundational game genres.
- [Challenges for Game Designers](https://books.google.com/books?isbn=9781584505808) (Brenda Brathwaite, Ian Schreiber, 2008, Chapter 1, The Basics (constraints on game design), and Chapter 14, Adding and Subtracting Mechanics). Paper exercises under tight rules, such as making a bad board game good by removing one mechanic.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Chapter 7, The Game Begins with an Idea). Where ideas come from, and how to state the problem and its limits before you brainstorm.

Shipped games:

- **Spelunky**: Walls can be broken, so the generator may leave places closed off. New monsters attack from directions the old ones do not, so pairs seem to cooperate, and items, monsters and shopkeepers follow simple rules that collide into stories nobody scripted. [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu)
