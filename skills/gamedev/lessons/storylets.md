# Storylets

Also called: storylet, quality-based narrative, salience, precondition, deck, weighted random, repeatable content, Fallen London, node groups, emergent narrative.

Small scenes with entry rules, picked by the state of the world. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/storylets/

## Symptoms

- random events repeat too often
- adding a side quest means editing the whole tree
- events happen in an order that makes no sense
- players see the same encounter again and again
- content is never triggered
- story needs to grow with updates
- quality based narrative

## Use it when

Use storylets for content that should fit many states: events on a map, random encounters, barks between missions, a game that gets updates, expansions or mods. Keep a fixed sequence for a tight plot with one right order, and drop it in as a storyline gated by one progress number. Left 4 Dead and Firewatch keep a written arc and let a matching system fill in around it.

## Not when

Do not replace a short linear plot with storylets. Do not let conditions call code with side effects. Do not rely on the order of files for priority. Do not ship without coverage data: conditions that no playthrough satisfies are dead content.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Selection rule: player choice, weighted draw, most specific, planner
- Condition granularity: how often each piece can appear
- Repeat policy and cooldowns
- Progress qualities: whether order holds
- Amount of content per situation: more lines where the player returns often
- Presentation: a menu, a place on the map or an interruption

## Targets and checks

Simulate thousands of runs with random choices and report storylets never played, the longest repeat streak and any step where only the filler was available. Play one storyline from a clean state: its parts must arrive in order. Save, load and draw again: the same seed and state must give the same result. Checking conditions twice must leave state unchanged.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Represent each storylet as data: stable ID, conditions over named world variables, effects, repeat policy (once, cooldown, always), priority or weight, and the content. Write a selector that collects the storylets whose conditions pass without side effects, applies the repeat policy, then picks by the chosen rule (player choice, weighted random, most specific). Apply effects only when one is actually played. Always keep a low-priority filler with no conditions. Order a storyline with one integer quality that each part tests and advances. Seed the random draw and save used IDs and cooldowns. Build a debug view listing every storylet with the first failing condition, and a way to set state by hand.

- **Unity:** One ScriptableObject per storylet, or Yarn Spinner node groups: nodes that share a title, each with a `when:` header, chosen by a saliency strategy (the default is random among the best least recently viewed).
- **Unreal:** One Data Asset per storylet with a Gameplay Tag Query for tag conditions plus explicit numeric checks. Keep the selector in a subsystem so levels share it.
- **Godot:** One Resource per storylet with conditions as data, StringName keys for variables, and the selector in an autoload.

## Traps

No fallback, so the player meets an empty menu. Repeating the same scene because nothing marks it as used. Conditions so narrow that content is written and never seen. Storing progress in a dozen flags that contradict each other instead of one number per storyline. Changing state inside the conditions, so that merely checking a storylet alters the world. No way to jump the game into a given state to test one.

## Variants

Ways to choose among the storylets that are allowed. Start with the simplest that gives the feel you want.

- **The player picks** (menus and maps): Show every allowed storylet and let the player choose. Cost: a list and the interface for it. Good: Player control; easy to debug.. Watch out: Too many options read as a chore list..
- **Weighted random draw** (variety): Draw one, as from a deck, as Reigns does. Cost: weights to tune. Good: Surprise with little code.. Watch out: Streaks and order that feels arbitrary..
- **Most relevant wins (salience)** (reactions): The game picks the storylet whose conditions fit the moment most closely. Cost: a score per candidate. Good: Add a general case, then special ones.. Watch out: The same winner repeats unless you track use..
- **A planner** (authored goals): Search for a chain of storylets that reaches a goal, as StoryAssembler does. Cost: search and a model of effects. Good: Shape without fixed links.. Watch out: Harder to predict and to debug..

## In VR

Deliver a storylet where the player can notice it: check where they are and what they are looking at before playing a scene in the world, and do not take control of the camera to show it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Storylets: You Want Them](https://emshort.blog/2019/11/29/storylets-you-want-them/) (Emily Short, 2019). What a storylet is, how to try it on index cards, and which older story shapes it can and cannot reproduce.
- [Sketching a Map of the Storylets Design Space](https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf) (Max Kreminski, Noah Wardrip-Fruin, 2018). Four ways storylet systems differ, with games for each: conditions, repeats, inner structure and selection.
- [Echo Bazaar Narrative Structures, part two](https://www.failbettergames.com/echo-bazaar-narrative-structures-part-two) (Failbetter Games, 2010). The studio behind Fallen London on qualities that unlock stories and keep their parts in order.
- [Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/) (Emily Short, 2016). Quality-based against salience-based selection, and why a game often keeps a written arc beside them.
- [Node Groups](https://docs.yarnspinner.dev/write-yarn-scripts/advanced-scripting/node-groups) (Yarn Spinner). Storylets as an engine feature: several nodes under one title with conditions.
- [Saliency](https://docs.yarnspinner.dev/write-yarn-scripts/advanced-scripting/saliency) (Yarn Spinner). Built-in ways to pick one candidate and how to write your own.

Shipped games:

- **Hades**: Give every story event its own requirements, sort events into priority tiers so critical news beats small talk, pick at random inside what qualifies, and play through a whole bark table before any line comes back. [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg)
- **Heaven's Vault**: Cut actions and lines into small pieces that each state what they need and what makes them redundant, track everything the player knows, group the pieces by scope, and generate clues on demand to steer the next location. [Heaven's Vault: Creating a Dynamic Detective Story](https://www.youtube.com/watch?v=o02uJ-ktCuk)
