# Colony sims

Also called: colony sim, colony management, needs and priorities, mood system, thoughts and moodlets, job queue, indirect control, story generator, mental break, emergent narrative, settlement game.

You cannot make them do it, but you should know why they didn't. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/colony-sims/

## Symptoms

- my colonists just stand around
- they ignore the job I want done
- players cannot tell why someone is unhappy
- one bad event wipes the whole colony
- too much micromanagement
- nothing interesting ever happens
- colonists all feel the same
- the AI walks into danger to eat
- players cannot see what is going on in a big colony

## Use it when

When the fun is watching people you care about deal with a world you arranged, over many hours. It suits a handful to a few dozen named characters. If the player wants exact control over each unit, make a strategy game. If people are only a resource, a factory or city builder shows the same flows with far less to explain.

## Not when

Don't simulate what the player cannot see or infer. Don't add a need that no colonist story or player decision depends on. Don't let random events kill the colony outright. Don't fix confusing behavior by making colonists obey instantly, show the reason first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- visible reason per action: whether behavior reads as a choice or a bug
- priority controls: how much steering the player has
- thresholds that interrupt work: how reliable people feel
- job claiming and distance: idle time and wasted walking
- number of needs: depth against what can be explained
- names, traits and memories: whether loss is felt
- event length and overlap: whether stories connect
- severity and recovery after loss: whether failure ends play
- event pacing: calm between blows
- colony size: how well each person can be known
- speed and pause controls: time to understand

## Shipping bar

What a shipped version does that a first working version leaves out: Defeat is made to stretch: winning raiders may take something and leave, a struggling colony expects less and so copes better, and losses can be rebuilt from, where a first version fights until everyone is dead.

Signs of the first-try version, to look for in a render or a run:
- one lost fight ends the run
- a colonist acts and nothing on screen says why

From ['RimWorld': Contrarian, Ridiculous, and Impossible Game Design Methods](https://www.youtube.com/watch?v=VdqhHKjepiE).

## Targets and checks

Pause at random moments and ask a player why a chosen colonist is doing what they do, then compare with the log. Count idle time per colonist and the reasons for it. Run unattended days with a script and look for deadlocked jobs, starvation beside food and break chains. Track how often one loss ends a colony. Ask testers afterward to tell you what happened, and note whether they use names. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build in this order. A grid map, three named colonists and a queue of jobs they claim and release. A priority table the player edits. Two needs that interrupt work at a low threshold and hold until nearly full. A reason string set with every decision, shown over the head and in a panel; build this before adding more behavior. Thoughts as short texts with a value and an expiry that add up to mood. A mild, temporary break when mood is low. Events that last days, so they overlap. A way to lose things and recover. Keep direct orders for emergencies only, if at all. Log every decision with its reason from the first day.

- **Unity:** Keep the simulation in plain C# apart from GameObjects, on its own tick; jobs and thoughts as data in ScriptableObjects; spread decisions over frames.
- **Unreal:** State Tree or a utility scoring component per colonist, Smart Objects for claimable work spots, and a subsystem that ticks needs; expose the reason string to the UI.
- **Godot:** Custom Resources for jobs and thoughts, one manager that ticks colonists in slices, AStarGrid2D for movement and Control panels for the reasons.

## Traps

People standing idle with no line saying why. A refusal that looks like a bug. Chores the player has to order one by one. Disasters with no warning and no cause. A single lost fight that ends the colony. Needs that all have the same answer. Events so quick that nobody connects cause and effect. Colonists who are only names, with no trait or history to tell them apart.

## Build it in this order

1. Three named colonists and a list of jobs they claim. Done when nobody stands idle for lack of a job they could reach.
2. A priority table. Done when a change in it shows on the map within seconds.
3. Hunger and sleep, with the reason over each head. Done when a tester can say why everybody does what they do.
4. Thoughts that add up to mood, and a mild break.
5. One raid or cold spell that costs something and leaves survivors. Done when testers retell it with names.
6. More needs, one at a time, each with its place on the screen.

## In VR

A colony reads well as a tabletop at arm's length. Put a colonist's reason next to them when pointed at, and do not fill the view with floating text.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- ['RimWorld': Contrarian, Ridiculous, and Impossible Game Design Methods](https://www.youtube.com/watch?v=VdqhHKjepiE) (Tynan Sylvester (Ludeon Studios), 2017, Minutes 5 to 25). RimWorld as a story generator: stretched failure, what gets cut, and what players read into simple pictures.
- [The Simulation Dream](https://tynansylvester.com/2013/06/the-simulation-dream/) (Tynan Sylvester, 2013). Why a deep simulation that players cannot perceive is wasted work.
- [The challenges of developing the colony sim, from Dungeon Keeper to Dwarf Fortress and beyond](https://www.pcgamer.com/games/strategy/the-challenges-of-developing-the-colony-sim-from-dungeon-keeper-to-dwarf-fortress-and-beyond/) (Rick Lane, PC Gamer, with Tarn Adams, Tynan Sylvester and Simon Roth, 2017). Three makers on how much control to give, pacing and showing what a colonist feels.
- [How RimWorld fleshes out the Dwarf Fortress formula](https://gamedeveloper.com/design/how-i-rimworld-i-fleshes-out-the-i-dwarf-fortress-i-formula) (Game Developer, interview with Tynan Sylvester). Small casts, abstract pictures and a storyteller that eases off.
- [Dwarf Fortress dwarves are more human than human, creator says](https://www.pcgamer.com/games/sim/dwarf-fortress-dwarves-are-more-human-than-human-creator-says-theyre-allowed-to-embody-bigger-emotions-theyre-allowed-to-make-bigger-mistakes-theyre-allowed-to-do-anything) (PC Gamer, interview with Tarn Adams, 2025). Why agents driven by needs feel right even when they make bad choices.

Shipped games:

- **RimWorld**: Treat the game as a story generator: threaten what characters care about instead of ending the run, make trouble last so events overlap, show little so players fill in intent, and cut what does not touch a character's emotional life. [RimWorld: Contrarian, Ridiculous, and Impossible Game Design Methods](https://www.youtube.com/watch?v=VdqhHKjepiE)
