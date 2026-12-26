# Toys, goals and limits

Also called: toy, toys vs games, sandbox, goals, constraints, paidia, ludus, find the fun.

A toy is fun to poke; a goal and a limit turn it into a game. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/toys-and-goals/

## Symptoms

- the prototype is fun to mess with but nobody plays it twice
- the game feels like a chore despite good content
- the team is building levels before the core action is fun

## Use it when

Use it when starting a new game from a mechanic, when a prototype is fun to mess with but nobody plays it twice, or when a game feels like a chore: check whether the toy underneath is still fun on its own.

## Not when

Do not use toy-first prototyping for games whose core is narrative or strategic planning, where the interesting part only exists with goals.

## Targets and checks

Turn the stages on one at a time and assert that the same input still gives the same throw in each. In playtests, log how long players play with the toy before stopping, then how long with each added stage. Note the stage at which players first react to a failure (sighs, retries). You cannot play the part of a new player. Prepare the build and the questions, and ask the person you work for to run the test.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Prototype the core action as a toy first: no goals, no score. Playtest it for at least two minutes and keep it only if people keep poking it unprompted. Then add one goal, then one limit (attempts, time or resource), then one obstacle, playtesting after each. Record which addition made players care about failure. Keep the toy's controls and physics values unchanged while adding structure, and put each stage behind its own switch, so the same build can run as a toy, with a goal, with a limit and with an obstacle.

- **Unity:** Prototype the toy in an empty scene with one script; add goals as separate components you can disable.
- **Unreal:** Build the toy in a test map with one actor; put goals and limits in the game mode so they can be swapped.
- **Godot:** Prototype the toy as one scene; add goals and limits in a separate parent scene that instances it.

## Traps

Building goals, levels and progression before the core action is fun to play with. Adding so many limits that the toy is never free to explore. Changing the toy's controls when adding goals, so playtests compare two different things. Keeping a toy that only amuses its own designer.

## In VR

Physical toys (throwing, stacking, swinging) are especially strong in VR; many successful VR games began as a physics toy.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How to Prototype a Game in Under 7 Days](https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days) (Kyle Gray, Kyle Gabler, Shalin Shodhan, Matt Kucic, 2005). The section Build the Toy First says it in two paragraphs: a core mechanic with no way to win, tuned until it is fun to touch, and only then goals.
- [Rules of Play: Game Design Fundamentals](https://mitpress.mit.edu/9780262240451/rules-of-play/) (Katie Salen, Eric Zimmerman, 2003, Ch. 7 Defining Games). A definition of games that shows exactly what a toy lacks: an outcome and the rules that make it uncertain.
- [The Chemistry Of Game Design](https://www.gamedeveloper.com/design/the-chemistry-of-game-design) (Daniel Cook, 2007). Skill atoms: an action, a rule, its feedback and what the player learns from it. It explains why an action stops being fun once there is nothing left to learn.
- [MDA: A Formal Approach to Game Design and Game Research](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) (Robin Hunicke, Marc LeBlanc, Robert Zubek, 2004). Shows how the same mechanics produce different dynamics and feelings once goals and limits are added.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, The Lens of the Toy). Schell's advice to make the core of a game fun to play with before adding goals.

Shipped games:

- **Townscaper**: Let the player build on an irregular grid whose dual is made only of four-sided cells, fill those with skewed corner pieces, and let a constraint solver pick pieces that fit together. Give rare pieces a high priority and strict edges. [How Townscaper Works: A Story Four Games in the Making](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making)
