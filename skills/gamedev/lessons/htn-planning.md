# HTN planning

Also called: HTN, hierarchical task network, HTN planner, task decomposition, compound task, primitive task, method, total-order forward decomposition, domain, world state.

Plan a whole sequence from a hierarchy your designers wrote. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/htn-planning/

## Symptoms

- designers keep adding special cases to the behavior tree
- the character stands still when nothing matches
- the character picks a lower-priority behavior when a better one applies
- the character keeps re-planning in the middle of a plan
- the character does a step that cannot work in the current situation

## Use it when

Use an HTN when designers want to author what a character does in which situation and need predictable results, and when the behavior is naturally layered: do X by doing A then B then C, with alternatives for when A is impossible. It suits characters that need a short plan whose steps depend on each other, such as taking cover before firing. Compared with GOAP, the author supplies the structure, so there is far less to search and the results are easier to predict. Compared with a behavior tree, it produces the whole sequence ahead of time and can look at what the earlier steps will have changed. Skip it when one-step reactions are enough, where a state machine or tree is simpler, when you want the AI to invent sequences nobody wrote, which is GOAP's strength, and when the world changes faster than a plan can run.

## Not when

Do not use an HTN when a character needs one-step reactions that a state machine or behavior tree covers more simply, or when you want sequences nobody wrote, which is what GOAP is for. Do not plan every frame, and do not make a plan depend on the order of two tasks whose effects trigger a re-plan. Do not ship without a catch-all method at the end of each compound task.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- method order: which behavior wins when several are valid
- world state facts and sensors: what the planner can tell apart
- expected effects: how far past a sensor result a plan can reach
- replan triggers: how fast a character reacts and whether it thrashes
- preconditions on primitive tasks: when a running plan is abandoned
- domain depth and partial plans: planning time
- operators: how each step looks on screen

## Shipping bar

What a shipped version does that a first working version leaves out: Primitive tasks carry expected effects, applied only while planning and validating, so the plan can continue past a result that only running the task will produce, such as seeing the enemy again after moving. The plan runner keeps checking the conditions of the current and remaining tasks and replans when one stops holding or an operator fails. A change made by a finished task's own effects does not start a new plan. A higher-priority behavior can take over: the planner records which method it chose in each compound task and compares a new plan with the running one by that record.

Signs of the first-try version, to look for in a render or a run:
- A character drops a follow-up action, such as the recovery after an attack, because its own effects made it replan.
- A step that the plan assumes will help (move there, then see the enemy) can never be planned, because nothing in the domain states the expected result.
- A character keeps patrolling or repeating a low-priority plan while a higher-priority method has become valid.

From [Exploring HTN Planners through Example](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter12_Exploring_HTN_Planners_through_Example.pdf).

## Targets and checks

Write unit tests that give the planner a world and assert the exact plan: for example, with an enemy visible, ammo and cover, assert [TakeCover, FireBurst, Reload]; with an enemy visible, ammo and no cover, assert [Charge, MeleeHit] and exactly one rollback. Assert that a rollback restores the working world and the stack by planning twice from the same inputs and comparing the plans. Enumerate every combination of the world's boolean facts and assert that each either returns a plan or the documented failure, with an empty stack on success. Log planning time and steps per plan and keep them under the budget, count re-plans per character per minute and look for thrashing, and check that a character with no matching condition follows the catch-all method. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement a total-order forward-decomposition HTN planner. Data: a domain of compound tasks, each with an ordered list of methods {condition on the world, subtasks}, and primitive tasks {precondition, effects, operator}. World state is a small struct of booleans or numbers. plan(root, world): copy the world into a working state, push the root on a stack, then repeat until the stack is empty: pop a task. If it is compound, pick the first method (starting at the task's resume index) whose condition is true in the working state, record a snapshot of the stack, the plan length and the working state, and push the method's subtasks so the first one is on top. If it is primitive, check its precondition against the working state, append it to the plan and apply its effects. On a failed precondition or no valid method, restore the most recent snapshot and resume that compound task from its next method; if there is no snapshot, return no plan. Run the plan one primitive operator at a time, re-checking each remaining task's precondition against a working copy, and plan again when the plan finishes, fails, or a sensor changes a fact the plan depends on. Add a debug view that lists each decomposition, rejected methods and rollbacks.

- **Unity:** No built-in HTN planner. Write the planner as plain C#: the domain as data, the world as a struct, and operators that drive a NavMeshAgent and Animator. Run planning on a timer or in a job, not every frame.
- **Unreal:** Behavior Trees and State Tree are the shipped tools. The engine also contains an HTNPlanner plugin, but it is marked experimental and is off by default, so do not build a game on it without testing it first. Otherwise write the planner in C++ or Blueprint, with tasks as objects holding preconditions, effects and an operator, and run it from a controller or a custom Behavior Tree task.
- **Godot:** No built-in planner. Write it in GDScript or C# with the world in a Dictionary or a small struct, and let a NavigationAgent do the walking inside operators.

## Traps

Rolling back the stack but not the working world, so the effects of a rejected branch leak into the next one. Having no final method with no condition, so a situation nobody thought of yields no plan and the character stands still. Putting methods in the wrong order: the first valid method wins, so the most urgent and most specific ones go first. Letting a task's own effects trigger a re-plan while the plan is running; the chapter's fix is to record why something is needed in the world state, such as a tired flag that a later recovery task clears, so the plan does not depend on the order of two tasks. Planning every frame instead of when the plan ends, fails, or a sensor changes the world. Shipping without a debug view that shows which methods were tried and why each was rejected.

## In VR

Planning cost is the same in VR but the frame budget is smaller: plan on a timer or spread it across frames, and keep characters near the player from re-planning in a single frame.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Exploring HTN Planners through Example](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter12_Exploring_HTN_Planners_through_Example.pdf) (Troy Humphreys, 2013). The source for this lesson: compound and primitive tasks, methods with conditions, the task stack with rollback, re-planning triggers, expected effects and priority checks, with a full example from Transformers: Fall of Cybertron.
- [Three States and a Plan: The A.I. of F.E.A.R.](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf) (Jeff Orkin, 2006). The goal-driven planner an HTN is usually compared with: facts, actions with preconditions, effects and costs, searched with A*.
- [The Behavior Tree Starter Kit](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter06_The_Behavior_Tree_Starter_Kit.pdf) (Alex J. Champandard, Philip Dunstan, 2013). The reactive alternative: how a behavior tree ticks and chooses, to compare with deciding a whole plan ahead of time.
