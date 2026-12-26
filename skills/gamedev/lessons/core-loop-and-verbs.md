# Core loop and verbs

Also called: core loop, gameplay loop, verbs, player verbs, skill atom, compulsion loop, loops and arcs, core mechanic.

What the player does again and again, and why it pays off. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/core-loop-and-verbs/

## Symptoms

- playtesters ask what they are supposed to be doing
- the game feels repetitive after ten minutes
- new abilities feel tacked on
- rewards do not change how the player plays

## Use it when

Use it at the start of a project, to decide what the player does every few seconds before building content, and when a game feels repetitive or aimless: check whether the loop completes, whether its reward feeds the next action, and whether the verbs combine. Larger loops (a level, a session, a season) wrap around the core loop and should feed it.

## Not when

Do not add a verb because another game has it; add one when it combines with existing verbs or opens a new kind of challenge.

## Targets and checks

Log each loop completion with a timestamp in a scripted run or a playtest, and report seconds per loop and the share of time spent in menus and travel. Build a table of every verb against every level challenge: how many challenges need it, and how many combine it with another verb. A verb with a zero in either column fails: give it a challenge, merge it or cut it. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the core loop as a cycle of player verb, challenge, feedback and reward, and measure how often it completes (seconds per loop) in playtests. List every verb and, for each pair of verbs, whether they combine into a new move or route. Cut or merge verbs that do not combine with at least one other. Make every loop step produce visible feedback within 100 ms.

- **Unity:** Instrument loop steps with analytics events (verb used, challenge met, reward granted) and timestamps to measure seconds per loop.
- **Unreal:** Log loop steps with gameplay tags and the Analytics plugin or Insights trace events, so loop timing can be graphed per playtest.
- **Godot:** Emit signals for each loop step and log them with timestamps to a CSV for playtest analysis.

## Traps

Adding verbs that never combine with the others, so each is a separate mini-game. A reward that does not feed back into the loop, such as points that buy nothing. A loop so long that the player forgets why they started it. Designing content before the core loop is fun in a gray box.

## In VR

In VR the verbs are often physical (grab, throw, duck). Keep loops short and comfortable: avoid verbs that require long arm-raised poses or fast turning.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Chemistry Of Game Design](https://www.gamedeveloper.com/design/the-chemistry-of-game-design) (Daniel Cook, 2007). Introduces skill atoms: the loop of action, simulation, feedback and the player's updated model, and how atoms chain into a game.
- [Loops and Arcs](https://lostgarden.com/2012/04/30/loops-and-arcs/) (Daniel Cook, 2012). Cook on loops (repeatable systems the player learns) versus arcs (one-time content such as story), and how games combine them.
- [MDA: A Formal Approach to Game Design and Game Research](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) (Robin Hunicke, Marc LeBlanc, Robert Zubek, 2004). Mechanics, dynamics and aesthetics: verbs and rules are mechanics, and the loop is the dynamic that play produces.
- [A Theory of Fun for Game Design, 2nd ed.](https://www.theoryoffun.com/) (Raph Koster, 2013, Chapters on fun as learning patterns). Why players stay while the loop still has patterns to master, and drift away once it is solved.

Shipped games:

- **Dome Keeper**: Waves of monsters put a clock on the mining, so which way to dig and how much to carry become real choices. What you bring back buys upgrades for digging or for fighting, and each phase gives the other its reason. [Dome Keeper — game overview](https://godotengine.org/showcase/dome-keeper/)
- **Papers, Please**: Make the dull action pleasant to do, tie pay to it, then add rules and people whose papers force a judgment. [Road to the IGF: Lucas Pope's Papers, Please](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-)
- **Prince of Persia**: When there is no room for new art, ask what one instruction can make out of art you already loaded. [How Prince of Persia Defeated Apple II's Memory Limitations](https://www.youtube.com/watch?v=sw0VfmXKq54)
