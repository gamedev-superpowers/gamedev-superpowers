# Dynamic difficulty adjustment

Also called: dynamic difficulty adjustment, DDA, adaptive difficulty, rubber banding, difficulty scaling, Hamlet, AI director.

A game that watches how you are doing and quietly adapts. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dynamic-difficulty-adjustment/

## Symptoms

- playtesters are split between 'too easy' and 'too hard'
- players quit at the same difficulty spike
- skilled players are bored in the first hours

## Use it when

Use it in single-player games with a wide audience, where one curve cannot fit everyone, and in long games where skill changes a lot over time. Avoid it in competitive games, speedrun-friendly games and anywhere the difficulty is the identity of the game. Offer manual difficulty choice as well; many players prefer to choose.

## Not when

Do not use DDA in competitive multiplayer or where players compare scores. Do not hide it in a game sold on fixed, hard challenge.

## Targets and checks

Simulate bots of low, medium and high skill and check each converges to the target band within a minute without oscillating. Log adjustments per session and confirm parameters stay within designer limits. Survey whether players noticed the adjustment. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose a performance signal (deaths per minute, damage taken, time to clear) and a target band. Each interval, move one or a few difficulty parameters toward the target with a small step and clamp them to designer limits. Prefer invisible levers (spawn rate, drop rates, enemy accuracy) over visible ones (enemy health bars). Add hysteresis so the game does not oscillate, log every adjustment, and allow players to opt out or choose a fixed mode.

- **Unity:** Keep difficulty parameters on a ScriptableObject or a service that spawners and AI read each spawn; log adjustments with analytics events.
- **Unreal:** Store difficulty parameters in a subsystem and read them from spawners and AI blackboards; expose limits in a Data Asset.
- **Godot:** Use an autoload singleton for the difficulty parameters, updated on a Timer, and read it from spawners and enemy scripts.

## Traps

Adjusting so fast that the difficulty swings back and forth. Making the adjustment visible, such as enemies with suddenly lower health. Letting players exploit it by losing on purpose before a hard section. Tuning DDA on developers, who are far better than the target players.

## In VR

In VR, adjust physical demand as well as skill demand: slower projectiles and fewer enemies from behind reduce fatigue and neck strain.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [AI for Dynamic Difficulty Adjustment in Games](https://users.cs.northwestern.edu/~hunicke/pubs/Hamlet.pdf) (Robin Hunicke, Vernell Chapman, 2004). Hamlet: DDA in Half-Life that adjusts item supply and enemy demand using inventory theory, designed to intervene as little as possible.
- [The case for dynamic difficulty adjustment in games](https://doi.org/10.1145/1178477.1178573) (Robin Hunicke, 2005). What a hidden adjustment must respect so that it does not spoil the game, the Hamlet system, and first results on whether players feel cheated.
- [The Designer's Notebook: Difficulty Modes and Dynamic Difficulty Adjustment](https://www.gamedeveloper.com/design/the-designer-s-notebook-difficulty-modes-and-dynamic-difficulty-adjustment) (Ernest Adams, 2008). A designer's view of difficulty modes versus DDA, and the exploits and trust problems DDA can cause.
- [Flow in games (and everything else)](https://doi.org/10.1145/1232743.1232769) (Jenova Chen, 2007). Flow and the case for letting players choose their own challenge, an alternative to automatic adjustment.

Shipped games:

- **NBA Jam**: A hidden modifier based on the score difference raised the odds for the trailing side and lowered them for the leader, in shots, steals, blocks, rebounds and more, to keep games close enough to pay for another period. [Classic Game Postmortem: NBA Jam](https://www.youtube.com/watch?v=Dp3Os2kk6V4)
