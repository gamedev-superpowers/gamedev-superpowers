# How genre rules were invented

Also called: genre, like Mario, like Zelda, Soulslike, metroidvania, roguelike, World 1-1, teaching without tutorial, bonfire, open world.

A genre is a set of rules that solved a problem, so borrow the problem along with the rules. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/genre-inventions-and-design-grammar/

## Symptoms

- it looks like the game it copies but does not feel like it
- players do not find a mechanic without a text box
- the checkpoint makes death meaningless or unbearable
- a borrowed mechanic fights the rest of the game
- testers stand around not knowing what to do next

## Use it when

Use it when a game is meant to be "like" another one, or when you mix genres. Write down the rules that make the original work, the problem each one solves and which of those problems your game has. Keep the rules that solve a problem you do have, together with whatever they depend on.

## Not when

Do not copy a mechanic without its cost, such as a bonfire that respawns nothing or a permanent death with nothing different on the next run. Do not put a genre label in the plan before naming the rules it stands for.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What death costs and returns: tension, and whether routes are worth repeating
- What starts an event (the player's position or a timer): who sets the pace
- The order in which verbs are introduced: what can be asked later
- Freedom of route (walls, climbing, gates): exploration against authored order
- What is generated and what is hand-built: surprise against precision
- Spacing of encounters: rest and boredom

## Shipping bar

What a shipped version does that a first working version leaves out: Events are tied to where the player goes rather than to a clock, nothing starts outside the player's control, a danger is signalled and leaves a way out before it kills, and automatic playtest records (position, health, weapons, time, deaths, saves) are graphed to find stretches that are boring or too hard.

Signs of the first-try version, to look for in a render or a run:
- an encounter fires on a timer while the player is elsewhere
- the first death comes with no warning
- there is no record of where testers died or waited

From [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-).

## Targets and checks

Give the first screen to someone who has not seen the game, say nothing, and record whether they use each verb before they need it. Graph deaths, damage and idle time by position to find dead stretches and spikes. For each borrowed rule, disable it in a test build and state what gets worse; if nothing does, cut it. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When asked to make a game like another, list the rules that make the original work and the problem each one solves, mark which problems this project has, and build only those rules together with what they depend on. Introduce each new verb where failing costs nothing, then ask for it where it costs something.

- **Unity:** Start encounters from trigger colliders (OnTriggerEnter) so events follow the player's position, and log deaths and idle time per trigger.
- **Unreal:** Start encounters from trigger volumes, and use the Visual Logger to record what happened around each death.
- **Godot:** Use the body_entered signal of Area2D or Area3D for position-based events, and log position, health and deaths per area.

## Traps

Copying the visible part and leaving out the cost that makes it work. Explaining with a text box what a safe first encounter could teach. Joining rules that fight each other, such as long scenes that cannot be skipped inside a loop meant to be replayed.

## In VR

A genre built on camera takeovers or fast turning may not carry over to VR. Keep the problem each rule solves and find a comfortable rule that solves it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). Valve's own rules for pacing, blame and playtest records.
- [How Miyamoto built Super Mario Bros.' legendary World 1-1](https://gamedeveloper.com/design/how-miyamoto-built-i-super-mario-bros-i-legendary-world-1-1) (Game Developer). Miyamoto on why the first level lets players learn the game by playing it.
- [Super Mario Bros. World 1-1 design, recapped from Eurogamer](https://soranews24.com/2015/09/09/super-mario-bros-creator-explains-how-and-why-he-designed-world-1-1-of-the-8-bit-classic-%E3%80%90video%E3%80%91/) (SoraNews24, 2015). A block-by-block reading of the level: the first mushroom and the harmless hole.
- [Original Super Mario Developers](https://iwataasks.nintendo.com/interviews/wii/mario25th/4/2/) (Satoru Iwata, Shigeru Miyamoto, Takashi Tezuka and others, 2010). Super Mario Bros. as the sum of Nintendo's earlier games.
- [Nintendo Classic Mini: NES special interview, The Legend of Zelda](https://www.nintendo.co.uk/News/2016/November/Nintendo-Classic-Mini-NES-special-interview-Volume-4-The-Legend-of-Zelda-1160048.html) (Nintendo, 2016). Where Zelda's adventure and treasure hunting came from.
- [A Brief History of Rogue](https://www.wichman.org/roguehistory.html) (Glenn R. Wichman, 1997). A co-creator on why the dungeon is built anew each game.
- [5 design lessons learned from Breath of the Wild](https://gamedeveloper.com/design/5-design-lessons-learned-from-i-the-legend-of-zelda-breath-of-the-wild-i-) (Game Developer, 2017). Climbing, gliding and moving the towers to open the world.
- [Demon's Souls Director Discusses Difficulty, Sequels, And More](https://gameinformer.com/games/demons_souls/b/ps3/archive/2009/11/05/feature-demon-s-souls-director-discusses-difficulty-sequels-and-more.aspx) (Game Informer, 2009). Miyazaki on why lost souls create suspense and accomplishment.
- [Dark Souls](https://en.wikipedia.org/wiki/Dark_Souls_(video_game)) (Wikipedia contributors). The bonfire and soul-recovery rules, and the interconnected world.
- [Dune II](https://en.wikipedia.org/wiki/Dune_II) (Wikipedia contributors). The game that set the format of real-time strategy without being its first example.
