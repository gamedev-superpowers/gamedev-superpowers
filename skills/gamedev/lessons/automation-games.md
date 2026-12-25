# Automation games

Also called: automation game, factory game, conveyor belts, throughput, bottleneck, production ratios, spaghetti factory, main bus, blueprints, tech tree, logistics puzzle.

The tangle you built an hour ago is now the level. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/automation-games/

## Symptoms

- players build it once and have nothing left to do
- my factory stopped and I do not know why
- one layout works for everything
- new tiers are just more of the same
- building by hand is tedious
- new players quit before they automate anything
- the game slows down with many items on belts
- there is no reason to keep expanding
- players never tear anything down

## Use it when

When the pleasure is designing a system and watching it run, and players will sit with a problem of their own making. It also works as one layer of a colony or survival game, where it retires chores. If the player should be acting every second, or the story sets the pace, a crafting menu does the job: a factory asks for long, quiet attention.

## Not when

Don't add enemies or timers to a factory before the building itself holds attention. Don't solve confusion by printing the ideal ratio for the player, show what is starved instead. Don't charge for tearing down. Don't simulate every item as a physics object or an engine entity.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- visible machine state: whether a stop can be traced
- recipe ratios: whether chains need thought
- shared inputs: whether new products disturb old ones
- belt and inserter rates: where the next bottleneck appears
- cost of removing and moving: whether players rebuild
- space and terrain: how long a tidy plan survives
- goal size and next goal: why to expand
- blueprints and copy tools: how much is design and how much repetition
- outside pressure such as enemies: stress against calm
- time to first automation: whether newcomers get there
- simulation cost per item: how large a factory can grow

## Shipping bar

What a shipped version does that a first working version leaves out: Joined belt pieces act as one line that stores the distance between items, so most ticks change a couple of numbers at its ends where a first version moves every item every tick.

Signs of the first-try version, to look for in a render or a run:
- tick time grows with the number of items sitting on belts
- items on a full, stopped belt still cost time

From [Friday Facts #176 - Belts optimization for 0.15](https://factorio.com/blog/post/fff-176).

## Targets and checks

Watch a new player until the first machine feeds another and time it. Log rebuilds and demolitions per hour, and the number of distinct layouts after each new tier. When production stops, ask the player why and see whether the screen told them. Run a save with ten times the expected items and measure tick time and frame time. Check that rates on screen match items counted at the goal. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the simulation apart from the drawing, on a fixed tick. Recipes are data: inputs, outputs, seconds. Every machine has a visible state: working, starved of which input, blocked, or unpowered, and every belt can show its rate. First loop: gather by hand, then one machine removes that chore, then a belt feeds it, then a goal consumes the product. Add a second product that shares an input so that ratios compete. Make placing, rotating and removing fast and free. Then add tiers that need new chains, a larger goal and limited blueprints. Store items on a belt as gaps between neighbors once counts grow, and draw them instanced.

- **Unity:** Simulation in plain C# or the Entities package on your own tick; items drawn with Graphics.RenderMeshInstanced, never one GameObject each.
- **Unreal:** A world subsystem that ticks the factory; belt items as Instanced Static Mesh instances, not actors; recipes in Data Assets or Data Tables.
- **Godot:** One node that ticks the factory; items drawn with MultiMeshInstance2D or 3D, not a node each; recipes as custom Resources.

## Traps

Machines that stop without saying why. Ratios so neat that one layout serves every item. New tiers that only ask for more of the same. A goal that, once reached, ends the reason to build. Demolishing that costs resources, so players keep bad layouts. Copying so free that one design is stamped everywhere: Satisfactory's team long resisted blueprints and then capped their size.

## Build it in this order

1. Gather by hand, and one machine that ends the chore. Done when testers are glad to stop.
2. A belt, a second machine and an order to fill. Time how long a new player needs to get here.
3. A state shown on every machine. Done when a tester can say why the line stopped.
4. A second product that shares an input. Done when testers tear something down.
5. Free moving and removing, then blueprints with a size limit.
6. A larger goal, and new recipes that the old layout cannot make.

## In VR

Long sessions of placing small parts tire the arms. Offer a table-sized view with pointer placement, and keep rates readable without leaning into them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Friday Facts #187 - Space science & 0.15 graphics](https://factorio.com/blog/post/fff-187) (V453000 (Wube Software), 2017, Space science). A short account of the endless bottleneck loop and of a finish line that broke it.
- [Friday Facts #241 - New player experience](https://factorio.com/blog/post/fff-241) (V453000 and Abregado (Wube Software), 2018). What was wrong with the tutorial and why it took so long to reach automation.
- [Friday Facts #331 - 0.18.0 release & Train pathfinder changes](https://factorio.com/blog/post/fff-331) (Wube Software, 2020). Why the expanding campaign was dropped.
- [Friday Facts #176 - Belts optimization for 0.15](https://factorio.com/blog/post/fff-176) (Wube Software, 2017). How to move very many belt items cheaply, with pictures.
- [Friday Facts #62 - The automation of Factorio](https://factorio.com/blog/post/fff-62) (Wube Software, 2014). The urge to automate a repeated chore, in the team's own words.
- [Deep dive: how Shapez.io went from web game to $1 million Steam hit](https://newsletter.gamediscover.co/p/deep-dive-how-shapezio-went-from) (GameDiscoverCo, with Tobias Springer). A factory game stripped down to reach people who found the big one too much.
- [Satisfactory interview with Snutt Treptow, part 2](https://www.godisageek.com/2024/02/its-cool-the-community-managed-to-do-that-satisfactory-interview-with-snutt-treptow-part-2/) (GodisaGeek, interview with Snutt Treptow (Coffee Stain), 2024). Why blueprints were resisted and then limited.
