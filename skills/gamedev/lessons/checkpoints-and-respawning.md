# Checkpoints and respawning

Also called: checkpoint, respawn, death penalty, autosave, restart, lives, corpse run, retry, soft lock, death loop.

Decide what a death takes away. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/checkpoints-and-respawning/

## Symptoms

- respawning takes forever
- I die as soon as I respawn
- checkpoint saved in a bad spot
- after dying a door stays closed
- enemies are gone or doubled after respawn
- losing everything on death feels unfair
- I have to watch the cutscene again
- the game got stuck in a death loop
- checkpoints too far apart

## Use it when

Any game where failure sends the player back. Short, exact challenges want instant restarts just before them. Long expeditions can cost more, if the player chose the risk and can see it.

## Not when

Don't copy a death penalty from another game without its level lengths. Don't add corpse runs to a game whose players should feel free to go elsewhere. Don't respawn into enemy range or without a short protection. Don't save over the only checkpoint.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- distance between checkpoints
- time from death to control
- what is restored, reset and kept
- the price: progress, currency, resources or nothing
- safety test before saving
- fallback to an older checkpoint
- help offered after repeated deaths
- respawn protection
- player-placed checkpoints
- how clearly a checkpoint is announced

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond storing a position: an explicit list of what is kept and reset, respawn that is close to instant for short challenges, checkpoints placed so that little solved work repeats, and death counted without punishing progress.

Signs of the first-try version, to look for in a render or a run:
- Only the player's position is restored
- The return takes longer than the attempt
- A death can leave the level unwinnable
- The autosave fires mid-danger

From [Super Meat Boy's McMillen Explains 'Why So Hard?'](https://gamedeveloper.com/game-platforms/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-).

## Targets and checks

Automate death at many points and compare the restored state with the snapshot field by field. Die during a cutscene, a pickup, a door opening, a boss phase change and in the air. Record time from death to control, and deaths per checkpoint; inspect any spot with repeated deaths in a row. Quit and reload after a death. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List every piece of state the level changes and mark each: restored to the checkpoint, reset to the level's start state, or kept across death. Store checkpoints as a snapshot of durable state under stable IDs, separate from live objects. Save only when a safety test passes (grounded, not under attack, no lethal hazard closing, a minimum of health and resources), otherwise wait. On death, rebuild transient things (enemies, projectiles, timers, moving platforms, physics props) from the snapshot, never by undoing changes one by one where a scene reload is cheap enough. Measure time from death to control and remove what fills it. Keep the previous checkpoint and offer it, or help, after repeated deaths at one place. Do not write a failed state over a good save.

- **Unity:** Keep the snapshot in a plain C# data class, reload the level with SceneManager.LoadScene and apply it, or reset objects through an interface they register with; objects that must survive use DontDestroyOnLoad.
- **Unreal:** Keep what survives in the GameInstance or a USaveGame; respawn with RestartPlayer from the GameMode, and reset level actors through their own reset function or by reloading the level.
- **Godot:** Keep the snapshot in an autoload, reload with get_tree().reload_current_scene() and apply it, or call a reset method on a group of resettable nodes.

## Traps

Saving in mid-air or under attack. Resetting enemies but not the doors, so the level is soft-locked. Keeping a consumed item spent while bringing back the enemy it was spent on. Replaying an unskippable cutscene after every death. A restart button that fires by accident. A checkpoint the player cannot tell they reached.

## In VR

Fade to black for the death and return, place the player facing the challenge, and keep the camera under their control throughout.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Super Meat Boy's McMillen Explains 'Why So Hard?'](https://gamedeveloper.com/game-platforms/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-) (Edmund McMillen (Team Meat)). Death's price as restart time and level length, and why the action never stops.
- [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0) (Maddy Thorson, 2017, Minutes 14 to 16). Room length, safe ground and how much progress a death takes.
- [Fear of Failing? The Many Meanings of Difficulty in Video Games](https://jesperjuul.net/text/fearoffailing/) (Jesper Juul, 2009). A study of failure and punishment: players liked feeling responsible, and setbacks are a cost apart.
- [DOOM source: g_game.c](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/g_game.c) (id Software, 1997). G_DoReborn and G_PlayerReborn: what a shipped game reloads and what it carries over.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games)). Die(): the death is counted, carried collectibles are released and the golden berry restarts the chapter.
  - Verified fact: Die() increments session deaths, calls Leader.LoseFollowers and exits with GoldenBerryRestart when a golden strawberry is carried.
- [Fixing the "Impossible (Auto Save) Scenario"](https://gamedeveloper.com/design/fixing-the-quot-impossible-auto-save-scenario-quot-) (Game Developer community blog). How an autosave at a bad moment traps a player, and escapes games have used.
- [Acid Nerve developers David Fenn and Mark Foster on making Death's Door](https://www.nme.com/features/gaming-features/acid-nerve-developers-david-fenn-and-mark-foster-on-making-deaths-door-3203321) (NME). Why its makers left out losing currency on death.

Shipped games:

- **Celeste**: Celeste gives each screen a small story and keeps it fixed through revisions. Whatever is not part of that story gets easier, and routes that cannot work are made to look impossible. [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0)
- **Devil May Cry 5**: Success need not be all or nothing: the exact frame still pays the full charge, a near try pays part of it, and after a death the player chooses how much to spend on health. [Devil May Cry 5: Creating a Standout Action Game](https://www.youtube.com/watch?v=CWi5gjxdh4o)
