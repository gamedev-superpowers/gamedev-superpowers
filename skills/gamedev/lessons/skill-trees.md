# Skill trees

Also called: skill tree, talent tree, tech tree, perks, respec, build diversity, character progression, skill points, cookie cutter build, upgrade tree.

A choice is real when two good players would take different sides. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/skill-trees/

## Symptoms

- everyone picks the same build
- players cannot tell what a skill point changed
- a player is stuck with a bad build and restarts
- respec leaves the character with wrong stats
- some skills are never taken
- players hoard points because they are afraid to choose

## Use it when

When a character grows over many hours and players should plan ahead and differ from each other. A short game is often better with a pick of one reward out of three, and a game where skill with the controls is the point may need no tree at all.

## Not when

Do not add a tree because the genre has one. Do not use nodes that only raise numbers if the player cannot feel the difference. Do not make refunds impossible in a game whose balance will keep changing.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- points available compared with total cost: how much is given up
- number and size of nodes: readable picks against fine tuning
- prerequisites and gates: how early a build takes shape
- respec price and where it can be done
- exclusive branches against collecting everything eventually
- skills as equippable slots instead of a permanent tree
- enemy variety: whether different builds are needed at all

## Targets and checks

Run the validator. In a test, take and refund random nodes many times and assert stats equal those of a fresh character with the same set. Simulate builds, or log playtests, and list nodes taken by nearly everyone or nearly no one. Ask players what the last point did.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store the tree as data: nodes with stable ids, cost, prerequisites, optional points-spent gates and effects expressed through the game's stat and ability system. Derive the character's stats from the owned set every time, never by adding and subtracting on click, so refunds cannot drift. Save ids; when a patch changes a node, refund the points. Write a validator for cycles, unreachable nodes and effects that depend on something no path grants. Let players preview a node's effect with real numbers and try before committing where possible. Offer a refund, and ask the user what it should cost and why; refund for free after balance changes. Prefer fewer nodes that change what the player does over many small percentages. Make the screen work with a controller and at the smallest text size.

- **Unity:** Nodes as ScriptableObjects referencing prerequisite nodes; an editor script validates the graph; save ids.
- **Unreal:** Nodes as Data Assets or a DataTable; grant effects through the Gameplay Ability System, removing the granted effects on refund.
- **Godot:** Nodes as Resources with an array of prerequisite ids; a @tool script validates the graph.

## Traps

A tree of tiny percentages nobody can feel. One node everyone must take. A node that does nothing without another the player cannot reach. Asking for a choice before the player has tried the thing. Changing a node in a patch and leaving old builds broken with no refund. A tree too large to read with a controller.

## In VR

Show a few choices at a time on a panel in the world rather than a whole tree in small text; large trees are tiring to read in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Branching out: How limiting skill choices made Diablo 2 more fun](https://gamesbeat.com/branching-out-how-limiting-skill-choices-made-diablo-2-more-fun/) (GamesBeat, with David Brevik, Erich Schaefer, Stieg Hedlund, 2018). The people who made the trees on why they limited classes and points, and how often they redid them.
- [Blizzard tackle World of Warcraft talent revamp criticisms, say old model is "unfixable"](https://pcgamer.com/blizzard-tackle-world-of-warcraft-talent-revamp-criticisms-say-old-model-is-unfixable) (PC Gamer, quoting Greg Street (Blizzard), 2011). A lead designer's case that large trees cannot be balanced into real choices.
- [Making Last Epoch | Skill Design](https://forum.lastepoch.com/t/making-last-epoch-skill-design/78179) (Justin Carpenter (Eleventh Hour Games), 2025). Concrete layout rules for a skill's tree, with a worked example of one contested node.
- [Path of Exile 2 passive skill respecs will no longer cost Scrooge McDuck levels of gold](https://pcgamer.com/games/rpg/path-of-exile-2-passive-skill-respecs-will-no-longer-cost-scrooge-mcduck-levels-of-gold) (PC Gamer, quoting Grinding Gear Games, 2024). A respec price curve flattened after release, and the situation that forced it.
- [Diablo 3's Ability System](https://gamedeveloper.com/design/diablo-3-s-ability-system) (Game Developer community blog, quoting Jay Wilson (Blizzard), 2012). The argument against permanent points and for swappable skills with free changes, from one designer's reading.
