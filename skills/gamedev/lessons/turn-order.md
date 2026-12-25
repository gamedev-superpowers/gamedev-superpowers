# Turn order

Also called: turn order, turn-based, initiative, action points, timeline, active time, speed stat, interrupt, overwatch, attack of opportunity, undo move, turn queue.

Decide who acts next, and let a player take a step back. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/turn-order/

## Symptoms

- a unit gets two turns in a row and nobody knows why
- the game softlocks when a unit dies during its own turn
- counterattacks trigger each other endlessly
- undo leaves a status effect or revealed fog behind
- the turn does not end until every animation has played
- the displayed turn order is wrong after a speed buff

## Use it when

Alternating sides suits small squads and puzzle-like fights, where the player plans several units together. Per-unit initiative or a timeline suits games where speed is a build choice worth showing. A shared action pool suits large armies. Real time with pause is the other answer when waiting for turns is the problem.

## Not when

Do not build a timeline when actions cost about the same: it plays like alternating turns with more to read. Do not add per-unit action caps and a shared pool and initiative together before one of them has been played. Do not allow undo where it becomes a free scouting tool. A single-unit game with one action per turn needs none of this: move the player, then move the enemies.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- side turns or per-unit order: how much the player can plan together
- shared or per-unit budget: whether there is something to give up
- cost per action: what speed is worth
- preview of the order: whether the choice can be made on purpose
- undo scope: how careful players must be
- animation speed and skip: how long waiting feels

## Targets and checks

Unit test the order: given speeds and costs, assert the exact sequence of actors for 50 actions, including ties, a unit added, a unit killed on its own turn and a speed change. Run the same seed twice and compare the logs. For undo, hash the whole state, execute then undo every action type, and assert the hash is unchanged, including random generator state. Trigger two units that counter each other and assert the chain ends. Time a full enemy turn with 20 units and offer skip if it is over a few seconds. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep a turn controller that owns the order and applies actions to plain game state; animation and UI subscribe to its events and never gate the rules. Choose one model and write it down: side turns, per-unit initiative, timeline (each action has a time cost, lowest time acts next, ties broken by a stable sequence number) or action points. Put round-based effects in the same queue as an entry. Resolve reactions and interrupts from a stack with a stated order and a rule that stops chains. Make every action a command with execute and undo (or snapshot the small state before it), and forbid undo past anything that revealed information or drew a random number unless the random state is restored too. Show the upcoming order on screen and update it while the player hovers an action.

- **Unity:** No built-in turn system: a plain C# controller with a priority queue or sorted list, awaited by coroutines or async for presentation. UnityEditor.Undo is editor-only, so gameplay undo is your own command stack.
- **Unreal:** No built-in turn system: keep the queue in the GameState and apply actions there. The Gameplay Ability System can model costs and reactions, but does not order turns.
- **Godot:** A Node that owns the queue and emits signals; await them for presentation. UndoRedo records do and undo methods and properties per action (create_action, add_do_method, add_undo_method, commit_action), with max_steps to bound history.

## Traps

Waiting for an animation to finish before the rules advance, so skipping or saving breaks. Ties decided by the order of a dictionary, which changes between runs. Reactions that trigger each other forever. Undo that moves the unit back but forgets the trap it set off, the fog it lifted or the random number it used.

## In VR

Put the turn order on the table or the wrist where it can be read by looking, not on a head-locked bar. Undo needs a deliberate button, because a controller ray misclicks more than a mouse.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Turn Time Systems](https://www.gridsagegames.com/blog/2019/04/turn-time-system/) (Josh Ge (Grid Sage Games), 2019). Time costs per action in a shipped roguelike, the exploit an energy-style system allowed, and the simple queue that replaced it, with a worked example.
- [Old World Designer Notes #1: Orders](https://www.designer-notes.com/old-world-designer-notes-1-orders/) (Soren Johnson, 2021). Replacing one move per unit with a shared pool, what it did to decisions, and the fight inside the team over limiting one unit.
- [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM) (Matthew Davis (Subset Games), 2019, Minutes 11 to 13). A timeline system and squad action points that were built, played and cut.
- [Timeline (Initiative)](https://madsheepstudios.itch.io/urtuk-the-desolation/devlog/58555/timeline-initiative) (MadSheep Studios, 2018). A shipped tactics game where abilities pay in speed, and a low gauge stops a unit reacting.
- [Command](https://gameprogrammingpatterns.com/command.html) (Robert Nystrom, 2014). Actions as objects, and undo and redo built from them.
- [UndoRedo](https://docs.godotengine.org/en/stable/classes/class_undoredo.html) (Godot Engine contributors, 2024). A ready history of do and undo steps.
