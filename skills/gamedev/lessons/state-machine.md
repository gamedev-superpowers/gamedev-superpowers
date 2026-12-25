# Finite state machine

Also called: FSM, state pattern, HFSM, hierarchical state machine, StateTree, state graph, AnimationNodeStateMachine, game states, character states, player states, enum states, state transitions.

Be in one state at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/state-machine/

## Symptoms

- boolean flags like isJumping && !isAttacking everywhere
- impossible state combinations
- behavior bugs on transitions

## Use it when

Use it for characters, doors, menus, match phases and enemies with a handful of modes. With more than about ten states, or with behavior shared by many, use nested states or a behavior tree. If two things are independent, such as walking and aiming, use two small machines.

## Not when

Do not build a state machine for something with one or two modes (a boolean is enough), or for independent things such as walking and aiming, which are two small machines. Do not drive gameplay from the engine's animation state machine (Animator, AnimationTree); keep animation and logic apart. Past about ten states, or when many states share behaviour, switch to nested states or a behavior tree rather than adding a framework first. The signal that you need one: several flags (isJumping, isAttacking) combined with if-statements that can reach impossible mixes.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Number of states and transitions: a mode with one caller may be a flag or a timer.
- Where transition rules live: in one table, inside each state, or spread over callbacks.
- Data against code: whether a new move needs a new state or a new row.
- Hierarchy: a rule shared by several states belongs in their parent.
- Independent machines: moving and aiming in one machine multiplies the states.
- Enter and exit code: timers and effects that nothing cleans up cause most stuck states.
- The layer that chooses: a behavior tree, a planner or a designer's script can pick the goal and leave the machine to carry it out.

## Shipping bar

What a shipped version does that a first working version leaves out: For Marvel's Spider-Man, Insomniac moved away from large behavior trees, where one small part used 34 nodes and a single node could need five callbacks, to small shared trees over state machines driven by data. Almost all standard enemies run the same tree and the same behaviors. A combo is a list of entries that say when it is allowed, how to get into place and which move to play, and the machine waits, approaches, attacks and ends from that data. This carried more than 50 enemy classes, and most new moves needed no change to the transition code.

Signs of the first-try version, to look for in a render or a run:
- Each enemy type has its own copy of the machine
- Adding an attack means editing transitions in several states
- Whether a state may run is decided in callbacks in other files
- Nothing on the screen or in the log shows the current state and why it changed

From [Marvel's Spider-Man AI Postmortem](https://www.youtube.com/watch?v=LxWq65CZBU8).

## Targets and checks

Test every state against every event and assert the expected next state, including events that must be ignored. Fuzz 10,000 random events and assert exactly one state is active at all times and enters minus exits is never more than one. Hurt the character mid-attack and assert the hitbox is off afterwards (cleanup lives in exit code). Re-enter a state and assert its timer is back at zero. Log every transition and read one run to check none are surprising. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define the states, and for each one a table from event to next state. Change state through one function that runs the old state's exit code, switches and runs the new state's enter code. Ignore events with no entry. Put timers inside the state that owns them so they reset on entry. Log every change.

- **Unity:** Animator state machines are for animation, not gameplay logic. Write a small C# FSM (or use Unity Behavior / visual scripting state graphs).
- **Unreal:** StateTree for gameplay/AI logic; Animation Blueprint state machines for animation only.
- **Godot:** No built-in gameplay FSM; a node-per-state pattern is common. AnimationTree has an AnimationNodeStateMachine for animation.

## Traps

Keeping the old flags next to the machine, which brings the impossible combinations back. Changing state in the middle of an update and then running the rest of the old state's code. Putting cleanup, such as turning a hitbox off, in one transition and not in the exit code, so it is skipped when the character is hurt. Adding a state for every combination of walk and weapon.

## In VR

Player-hand interaction (empty, hovering, grabbing, holding, two-handed) is a classic place for an explicit FSM; most grab bugs are missing transitions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Statecharts: A Visual Formalism for Complex Systems](https://doi.org/10.1016/0167-6423(87)90035-9) (David Harel, 1987). Hierarchical and parallel states, the answer when a flat FSM explodes in transitions.
- [Game Programming Patterns](https://gameprogrammingpatterns.com/state.html) (Robert Nystrom, 2014, State chapter). Walks from flag soup to an FSM, then to hierarchical and pushdown automata, with game examples.
- [Programming Game AI by Example](https://www.oreilly.com/library/view/programming-game-ai/9781556220784/) (Mat Buckland, 2005, Ch. 2 State-Driven Agent Design). Enter/Execute/Exit states, global states and messaging in C++.
- [Three States and a Plan: The A.I. of F.E.A.R.](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf) (Jeff Orkin, 2006). Shows where a small FSM stops scaling and planning (GOAP) takes over; good for deciding what NOT to put in an FSM.
- [Half-Life SDK: schedule.cpp](https://github.com/ValveSoftware/halflife/blob/master/dlls/schedule.cpp) (Valve, 1999). Monsters run schedules (lists of tasks); condition bits such as 'hear sound' interrupt a schedule and let the AI pick a new one.
- [Marvel's Spider-Man AI Postmortem](https://www.youtube.com/watch?v=LxWq65CZBU8) (Adam Noonchester (Insomniac Games), 2019, Minutes 1 to 15). Why a team replaced complicated behavior trees with small trees over data-driven state machines, with the costs it found.

Shipped games:

- **F.E.A.R.**: A three-state FSM plus a goal-oriented action planner produced squad tactics that looked smart without hand-scripted transitions. [Three States and a Plan: The A.I. of F.E.A.R.](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf)
- **For Honor**: Searching a large mocap database every few frames for the best-matching pose replaced hand-built blend trees and stayed responsive to input. [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road)
- **Half-Life (1998)**: Half-Life's monsters run schedules, short scripts of tasks like 'find cover' or 'reload'. Conditions such as seeing the enemy or hearing a sound interrupt the current schedule and choose a new one. Designers could also take a monster over with scripted_sequence for story beats. [Half-Life SDK: schedule.cpp](https://github.com/ValveSoftware/halflife/blob/master/dlls/schedule.cpp)
