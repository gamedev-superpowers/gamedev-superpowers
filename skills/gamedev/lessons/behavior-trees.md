# Behavior trees and utility AI

Also called: BT, utility AI, GOAP, HTN, goal oriented action planning, selector and sequence, AI decision making, blackboard, State Tree, LimboAI, Beehave, Unity Behavior.

How an NPC picks what to do next. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/behavior-trees/

## Symptoms

- NPC flips between two actions every frame
- AI logic is a huge if/else nobody can change
- cannot tell why the NPC chose an action
- AI tick is expensive with many NPCs

## Use it when

Behavior trees for most action-game enemies and companions. Utility AI when the right choice depends on many continuous factors. Finite state machines remain fine for small, fixed sets of states such as animation or door logic.

## Not when

Do not build a behavior tree for an enemy with three to five modes (patrol, chase, attack): a state machine is clearer. Do not add utility scoring unless many continuous factors compete (health, distance, ammo), and do not add a planner for that. Use the engine's tree if it has one (Unreal Behavior Trees, Unity Behavior) instead of writing a runner. Ticking a whole tree every frame for hundreds of NPCs is a performance problem to solve with event-driven or time-sliced ticks, not a reason to change the model.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Branch order and aborts: whether an urgent need can interrupt what is running.
- Commitment: a bonus for the current action and a minimum time before changing, against flipping.
- Sensing: an NPC that reacts to stale or noisy facts looks indecisive with any decision model. Check what it believes first.
- Tick rate and staggering: the CPU cost of many NPCs, before any change of model.
- Animation and movement: an NPC that chose well but blends badly or gets stuck reads as stupid.
- The debug view: shows which of the above it is.

## Shipping bar

What a shipped version does that a first working version leaves out: Halo 2 runs a graph of about 50 behaviors whose children compete, mostly as prioritized lists where a higher one can interrupt at any time. Impulses lift a behavior's priority when a condition holds, events such as a leader dying add a temporary behavior into the tree for a second or two so that higher priorities still get their say, a style switches sets of behaviors on and off per character or order, and level designers direct squads with orders instead of editing trees.

Signs of the first-try version, to look for in a render or a run:
- An agent flips back and forth between two actions on alternate ticks
- An urgent event waits for the current long action to finish
- Reactions are hard-coded in event handlers and fire even when something more important is happening
- Every character type is a separate copy of the tree
- A player cannot guess why the agent did what it did

From [GDC 2005 Proceeding: Handling Complexity in the Halo 2 AI](https://www.gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai).

## Targets and checks

Add a debug view that logs the active branch or the action scores per NPC. Write scenario tests: low health with an enemy near must pick the expected action; a higher-priority condition appearing mid-patrol must interrupt within one tick. For utility AI, set two scores within 5% and run 10 s and assert no more than one or two action switches (commitment works). Profile 200 NPCs and assert AI time stays under your budget (for example 1-2 ms per frame) at the designed tick rate (for example 5 Hz). Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use a behavior tree for authored, readable behavior (combat flow, bosses, scripted roles) with conditions as decorators that can abort lower-priority branches; use utility scoring where many needs compete (survival NPCs, squad tactics), with response curves per input, a bonus for the current action (~10–25 %) and a minimum time before re-deciding; log or visualize the active branch or the scores in a debug view.

- **Unity:** Unity Behavior package (graph-based behavior trees); utility AI is usually custom code or an asset.
- **Unreal:** Behavior Trees + Blackboard with decorators and services; State Tree as the newer alternative, which also has utility selection (Try Select Children With Highest Utility, or At Random Weighted By Utility). In a Behavior Tree, utility scoring is custom code.
- **Godot:** No built-in BT; LimboAI and Beehave are the common addons.

## Traps

Ticking the whole tree every frame for hundreds of NPCs instead of event-driven or time-sliced ticks. Huge trees with no subtrees. Utility scores with no commitment, so NPCs dither. Curves that are never visualized, so nobody knows why an action wins.

## Variants

Game AI architectures trade strict designer predictability against reactive scoring and automatic multi-step planning.

- **Finite State Machine (FSM)** (1980s →): Named states connected by explicit transition arrows; only one state runs at a time. Cost: negligible. Good: dead simple, rock-solid for animation controllers and small enemy loops. Watch out: transitions explode as states grow (spaghetti graphs).
- **Hierarchical FSM (HFSM)** (1990s →): Nest sub-states inside super-states so shared transitions (like TakeDamage) live in one parent. Cost: very low. Good: tames transition clutter while keeping FSM clarity. Watch out: still rigid when priorities change dynamically mid-action.
- **Behavior Tree (BT)** (2004 → (Halo 2)): Tree of Selector, Sequence, Decorator and Leaf tasks ticked from the root; tasks return Running, Success or Failure. Cost: low. Good: modular reusable subtrees, great visual editor debugging, industry standard. Watch out: rigid left-to-right priority can feel robotic without cooldowns or utility selectors.
- **Utility AI** (2000 → (The Sims)): Score every candidate action continuously via response curves (health, distance, ammo) and pick the highest. Cost: low–medium. Good: organic nuance and graceful trade-offs in open-ended sims and combat. Watch out: can oscillate between close scores without inertia/hysteresis bonuses.
- **GOAP / HTN Planners** (2005 → (F.E.A.R., Horizon)): Search forward/backward over preconditions and effects to assemble multi-step action plans at run time. Cost: medium. Good: emergent tactical improvisation (kick table for cover, flank, reload). Watch out: harder to author and debug when a designer wants exact scripted beats.

## In VR

In VR the player is close to NPCs and watches them for longer, so decision dithering and robotic switching are more visible; add commitment and blend animations between actions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Behavior Tree Starter Kit](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter06_The_Behavior_Tree_Starter_Kit.pdf) (Alex J. Champandard, Philip Dunstan, 2013). A practical implementation guide: node types, memory layout and event-driven ticking.
- [GDC 2005 Proceeding: Handling Complexity in the Halo 2 AI](https://www.gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai) (Damian Isla, 2005). The talk that popularised behavior trees in games: prioritised behaviors, impulses and stimulus.
- [Improving AI Decision Modeling Through Utility Theory](https://www.gdcvault.com/play/1012410/Improving-AI-Decision-Modeling-Through) (Dave Mark, Kevin Dill, 2010). Response curves, scoring and normalization for utility-based AI.
- [Behavior Trees in Robotics and AI: An Introduction](https://arxiv.org/abs/1709.00084) (Michele Colledanchise, Petter Ögren, 2018). Formal treatment of behavior trees, their relation to state machines and how to design them.
- [AI for Games, 3rd ed.](https://www.routledge.com/AI-for-Games-Third-Edition/Millington/p/book/9781138483972) (Ian Millington, 2019, Ch. 5 Decision Making (behavior trees, utility)). Textbook coverage of decision trees, state machines, behavior trees and goal-oriented approaches.
- [Unreal Engine AI Tutorial: Create AI with Behavior Trees](https://www.youtube.com/watch?v=tq-ULFuNyig) (Tom Looman, 2018). Practical introduction to Unreal's Behavior Tree, Blackboard, tasks and services. Skip to 3:37 for the behavior tree part.
- [Journey into Utility AI with Unreal Engine (Part 1)](https://tomlooman.com/unreal-engine-utility-ai-part1/) (Tom Looman, 2018). Why he moved from Unreal's Behavior Tree to utility scoring for some decisions, with an implementation outline. Good for the 'when a BT is the wrong tool' question.
- [Half-Life SDK: schedule.cpp](https://github.com/ValveSoftware/halflife/blob/master/dlls/schedule.cpp) (Valve, 1999). Monsters run schedules (lists of tasks); condition bits such as 'hear sound' interrupt a schedule and let the AI pick a new one.
- [Game AI Pro: Collected Wisdom of Game AI Professionals](http://www.gameaipro.com/) (Steve Rabin (ed.), 2013, Ch. 10 Building Utility Decisions into Your Existing Behavior Tree). Adding utility scoring to a behavior tree instead of replacing it.

Shipped games:

- **F.E.A.R.**: A three-state FSM plus a goal-oriented action planner produced squad tactics that looked smart without hand-scripted transitions. [Three States and a Plan: The A.I. of F.E.A.R.](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf)
- **Half-Life (1998)**: Half-Life's monsters run schedules, short scripts of tasks like 'find cover' or 'reload'. Conditions such as seeing the enemy or hearing a sound interrupt the current schedule and choose a new one. Designers could also take a monster over with scripted_sequence for story beats. [Half-Life SDK: schedule.cpp](https://github.com/ValveSoftware/halflife/blob/master/dlls/schedule.cpp)
- **Left 4 Dead**: Valve used the highest of four survivor intensity estimates to pace encounters. The director maintained full pressure for 3 to 5 seconds after a peak, then let the fight wind down. The navigation mesh helped it place new threats out of sight. [The AI Systems of Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
- **Dishonored 2**: Keep a grid of cells over the navmesh, spread search influence from each sighting at about the player's speed, let guards wipe the cells they can see, and give the group its own behavior tree that hands out roles. [Taking Back What's Ours: The AI of Dishonored 2](https://www.youtube.com/watch?v=VoXSJBVqdek)
