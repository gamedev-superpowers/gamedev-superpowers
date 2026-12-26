# Quests and objectives

Also called: quest system, quest state, objectives, quest log, journal, mission system, soft lock, sequence breaking, quest tracking, essential NPC, quest marker.

The player will not do it in your order. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/quests-and-objectives/

## Symptoms

- picking up the quest item early soft-locks the quest
- quest will not advance after loading a save
- killing an NPC breaks the main quest
- patch broke quests in existing saves
- quest marker points to the wrong place
- quest log says one thing and the world another

## Use it when

When progress spans several places or sessions and the player should be able to check what comes next. For a linear level, a handful of flags and a line of text is enough. Do not build a quest editor before you have written three quests by hand and seen what they share.

## Not when

Do not build a general quest graph editor for a game with a few linear goals. Do not write each quest as its own script with private flags that nothing else can query. Do not revive or teleport characters silently to repair a quest if the story treats death as real.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- linear steps or a graph of prerequisites: how much freedom, how many paths to test
- protected characters and items against consequences the player can cause
- failure told to the player or kept silent
- one tracked quest or several markers at once
- exact marker, search area or directions in dialogue
- autosave before points that can botch a quest
- number of verbs objectives can use: faster authoring against variety

## Targets and checks

For each quest, run scripted tests that do the objectives in every order, obtain the item before accepting, kill each involved character at each state, and save and load between every step. Assert each run ends completed or visibly botched, never waiting. Load saves from the last released build after changing a quest. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model each quest as data plus a small saved state: stable quest id, a forward-only state (unknown, mentioned, accepted, achieved, completed), a botched or failed flag, and the set of completed objective ids. Objectives test the world (has item, is dead, area visited) as well as listening for events, and are re-evaluated on accept and on load, so work done early counts. Express order as prerequisites, not as a step index, unless the story truly demands a line. All changes go through one quest manager callable from dialogue, triggers, combat and scripts; log every transition with its cause. The log, the tracked objective and the map marker read from this state and are never stored apart. For each quest NPC and item, decide what happens if it dies, is sold, destroyed, stolen or unreachable: protect it, provide another route, or botch the quest and say so. Keep ids stable across patches and add a migration when a quest changes shape. Add a debug view that lists quest states and can set them.

- **Unity:** Quest definitions as ScriptableObjects with string ids; runtime state as plain serializable classes in a manager that raises C# events; save only the state.
- **Unreal:** Quest definitions as Data Assets, a quest subsystem (UGameInstanceSubsystem) holding the state and broadcasting delegates, the state copied into a USaveGame object. Gameplay Tags can name facts that conditions check.
- **Godot:** Quest definitions as Resources, an autoload quest manager that emits signals, state saved as a Dictionary keyed by quest id.

## Traps

Listening only for the pickup event, so an item already in the bag does not count. Saving the position in a list of steps, so adding a step in a patch moves every player. Letting a marker, a log line and the real condition be edited separately. Failing a quest with no way for the player to find out. A main quest that one dead character can end.

## In VR

Do not pin a quest log to the face. Put it in a journal or on the wrist, and repeat a new objective aloud or in the world, because small corner text is easy to miss.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quest Implementation](https://www.youtube.com/watch?v=pw6tOlmwwYE) (Timothy Cain, 2023, 2:19 to 8:26, states, the botched flag and the manager). A compact quest data model from a developer who used it in several shipped RPGs.
- [Building Non-linear Narratives in Horizon: Zero Dawn](https://www.slideshare.net/slideshow/building-nonlinear-narratives-in-horizon-zero-dawn/72990463) (Leszek Szczepański (Guerrilla Games), 2017). Relaxed and strict quest systems, quests as graphs of verb-driven steps, and the problem of undoing a step.
- [Baldur's Gate 3 dev says it's Larian's philosophy to 'fuel and reward' player creativity](https://pcgamer.com/games/rpg/baldurs-gate-3-programmer-says-its-larians-philosophy-to-fuel-and-reward-player-creativity-they-found-a-way-to-exploit-the-game-let-them-have-it-its-awesome) (PC Gamer, on a talk by Mihail Kostov (Larian), 2024). A working checklist of how players break quests.
- [A QA breakdown of The Outer Worlds' elusive companion killing bug](https://www.gamedeveloper.com/production/a-qa-breakdown-of-i-the-outer-worlds-i-elusive-companion-killing-bug) (Game Developer, on a thread by Taylor Swope (Obsidian), 2019). How a broken quest state was traced to two systems meeting.
- [Level and Quest Design Collaboration from 'Skyrim' to 'Starfield'](https://www.youtube.com/watch?v=oLjVwfUABvw) (Daryl Brigner, Will Shen, 2024). Two former Bethesda designers on who writes quest scripting, who owns the location and how the two work together.
- [Running your ink: saving and loading](https://raw.githubusercontent.com/inkle/ink/master/Documentation/RunningYourInk.md) (inkle, 2026). If your quest logic lives in a narrative script, how its state goes into the save.

Shipped games:

- **Heaven's Vault**: Cut actions and lines into small pieces that each state what they need and what makes them redundant, track everything the player knows, group the pieces by scope, and generate clues on demand to steer the next location. [Heaven's Vault: Creating a Dynamic Detective Story](https://www.youtube.com/watch?v=o02uJ-ktCuk)
