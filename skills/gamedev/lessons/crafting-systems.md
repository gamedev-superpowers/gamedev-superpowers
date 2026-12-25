# Crafting systems

Also called: crafting system, recipes, crafting table, tech tree, blueprints, resource gathering, survival crafting, recipe discovery, materials, disassembly.

A recipe should send the player somewhere or make them choose. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/crafting-systems/

## Symptoms

- crafting feels like a chore
- players look up every recipe on a wiki
- inventory fills with materials nobody uses
- players are overwhelmed by the recipe list
- players make infinite money by crafting and selling
- nothing new happens in crafting after the first hour

## Use it when

When gathering already takes the player to places worth visiting and several things compete for the same materials. If there is one upgrade path and no trade-off, a shop or a direct unlock says the same thing with fewer clicks.

## Not when

Do not add crafting because survival games have it. Do not add intermediate materials to make the chain look deep. Do not require the player to guess combinations to progress.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of intermediate steps
- how recipes unlock: all at once, by finding, by scanning, by experiment
- where each material comes from: a reason to travel
- materials shared between recipes: the source of trade-offs
- batch crafting, automatic intermediates and crafting from storage
- crafting time and station location: waiting and walking
- dismantling return and sale price: exploits and regret
- stack size and inventory limits for materials

## Targets and checks

Count actions and seconds from opening the menu to holding the most common item. Run the graph test for value loops, orphan materials and inputs not obtainable at unlock time. Log what is crafted and in what order in playtests, and remove or merge recipes nobody makes. Ask testers what they are gathering and why.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define recipes as data (inputs, outputs, station, unlock condition) and check all inputs and output space before removing anything, so a craft is all or nothing. Before adding a recipe, state which decision or trip it creates; if none, fold it into another or make it an unlock. Unlock recipes when they become relevant: found with their ingredients, scanned or learned, not all at once. In the menu show what can be made now, what is missing and where the missing item is found; offer craft-many and crafting intermediates automatically; let materials in nearby storage count if the design does not rely on carrying them. Treat discovery by experiment as optional, with hints. Simulate the recipe graph for exploits and unreachable inputs. Ask the user what the player should feel short of.

- **Unity:** Recipes as ScriptableObjects referencing item definitions; an editor test walks the graph.
- **Unreal:** Recipes as rows of a DataTable or as Data Assets; run the graph check as an automation test.
- **Godot:** Recipes as Resources with arrays of input and output entries; a @tool script checks the graph.

## Traps

Intermediate parts that are only ever used for one thing and add a click. Showing hundreds of recipes on the first day. Discovery by trying every pair of items. Not showing where a missing ingredient comes from. No way to craft many at once. Materials that fill the inventory and have no use. A recipe loop that prints money.

## In VR

Physical assembly, placing parts by hand, is pleasant the first times and slow the fiftieth. Keep it for rare or meaningful items and give common ones a quick button on the bench.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Mining Your Own Design: Crafting the Crafting System in Astroneer](https://www.youtube.com/watch?v=oCwQtZcLrVs) (Aaron Biddlecom, Elijah O'Rear (System Era), 2020, From 5:20 why it was flat, from 28:13 materials chosen from the outputs). A shipped crafting system taken apart and rebuilt during early access, including the argument over how much complexity it needed.
- [How we unbroke our crafting system](https://gamedeveloper.com/design/how-we-unbroke-our-crafting-system) (Butterscotch Shenanigans, 2015). What handing out every recipe at once did to Crashlands, and recipes as something to find.
- [The Design of Subnautica](https://www.youtube.com/watch?v=7R-x9NSBS2Y) (Charlie Cleveland (Unknown Worlds), 2019, From 32:17, the growing crafting menu). A short recipe list that points at the first goals and grows with what the player scans.
- [Subnautica Postmortem](https://www.youtube.com/watch?v=fkjY_R7zQsM) (Jonas Boetel (Unknown Worlds), 2019, From 29:53, logging what players craft). Using a record of every crafted item to tune pacing and the tech progression.
- [How CD Projekt Red made crafting work with Witcher 3's dynamic economy](https://gamedeveloper.com/design/how-cd-projekt-red-made-crafting-work-with-i-witcher-3-i-s-dynamic-economy) (Game Developer, on a talk by Matthew Steinke (CD Projekt Red), 2015). Pricing crafted items against their parts, a disassembly exploit and what weight and inventory limits did.
