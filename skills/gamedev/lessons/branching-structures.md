# Branching structures

Also called: branching narrative, choice, branch and bottleneck, gauntlet, time cave, quest, sorting hat, delayed consequence, story flags, illusion of choice.

Every choice doubles the pages, so the paths have to meet again. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/branching-structures/

## Symptoms

- choices do not matter
- story branches are exploding
- too much writing for one playthrough
- players cannot tell their choice did anything
- branching dialogue is impossible to test
- stuck in a dialogue loop
- all endings feel the same

## Use it when

Pick the shape before writing. Use a gauntlet for one strong story with real danger, branch and bottleneck for a long story about who the character becomes, a time cave for short replayable tales, and an open map or quest shape when places matter more than order. If content has to be added for years, look at storylets instead.

## Not when

Do not promise a branching story the budget cannot finish: count scenes per playthrough against scenes written before choosing a shape. Do not merge without reading state afterwards. Do not add a choice only to break up text. Do not index story progress by array position, which breaks saves when a scene is inserted.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Shape: where paths split and where they meet
- Acknowledgement: what the game says right after the choice
- Delayed payoff: later scenes that read state
- Choice quality: options the player can reason about and wants
- Length of a run against total writing: how much each player sees
- Replay support: skipping seen text, checkpoints

## Targets and checks

Run an automated walker that takes every choice and report unreachable nodes, dead ends and variables never read. Count words written and words seen in an average run. Play two opposite runs and list the differences a player would notice. Load a save made before adding a scene: it must resume at the same place.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before writing scenes, choose a shape per act (gauntlet, branch and bottleneck, sorting hat, quest, open map, time cave) and write down where paths rejoin. Store choices as a small set of named variables with a type, a default and the scenes that read them. After every choice, show within a few lines that it was heard: a reaction, a changed line or a visible consequence. Pay each tracked variable off at least once later. Keep the story graph as data with stable node IDs, validate it in a test (every node reachable, every path reaches an ending, no variable written and never read, no read before write) and support saving the current node plus variables.

- **Unity:** Keep the graph in a script language such as ink or Yarn Spinner, which have Unity integrations, or in ScriptableObjects with string IDs. Put story variables in one serializable object so saves are one write.
- **Unreal:** Keep nodes as Data Table rows with a row name per node, and story flags as Gameplay Tags or a struct in the save game.
- **Godot:** Keep the graph in a dialogue addon or in Resource files, and story variables in one autoload that the save system serializes.

## Traps

Writing the first act as a wide tree and running out of time for the ending. Merging paths and forgetting what the player did. Offering choices where one option is plainly right. Killing the player for a guess they had no way to make. Tracking so many flags that no one can test the combinations. Drawing the story only as a diagram and never playing a full run of it.

## Variants

Common shapes. Long games usually chain several, one per act.

- **Time cave** (short and replayable): Every choice opens new ground and paths rarely meet. Cost: writing grows with every level of depth. Good: Choices change everything.. Watch out: Each player sees a small part..
- **Gauntlet** (one strong story): A main line with side paths that end, loop back or rejoin. Cost: little more than a linear story. Good: Easy to write; most players see most of it.. Watch out: Little sense of shaping events..
- **Branch and bottleneck** (a character grows): Branches rejoin at fixed events while state remembers the route. Cost: tracking and testing state. Good: Room for long stories that still differ.. Watch out: Early runs look alike..
- **Sorting hat** (a few distinct stories): Early choices sort the player into one of several long branches. Cost: close to writing several stories. Good: Real differences.. Watch out: Much of the writing per player is never seen..
- **Quest** (a journey): Small clusters of branches spread over places, pointing the same way. Cost: many modular scenes. Good: Each route has its own character.. Watch out: Hard to keep one tight plot..
- **Open map** (exploration): The player moves back and forth between places and state changes what is there. Cost: state on every location. Good: Free order.. Watch out: The story moves slowly..

## In VR

Choices have to be picked without a pointer on a flat menu: offer large world-space buttons, gestures or voice with a visible confirmation, and do not force a timed choice on a player who is looking elsewhere.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Standard Patterns in Choice-Based Games](https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games/) (Sam Kabo Ashwell, 2015). The shapes, each with a diagram, real examples and what it costs to write.
- [By the Numbers: How to Write a Long Interactive Novel That Doesn't Suck](https://www.choiceofgames.com/2011/07/by-the-numbers-how-to-write-a-long-interactive-novel-that-doesnt-suck/) (Dan Fabulich, 2011). The arithmetic of branching, and how delayed consequences through numbers keep choices meaningful.
- [Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/) (Emily Short, 2016). What to do when a tree is the wrong tool.
- [Writing with ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md) (inkle). The weave and gather syntax, built so that options separate the paths and gathers bring them back.
- [Achieving the Illusion of Agency](https://ciigar.csc.ncsu.edu/files/bib/Fendt2012-IllusionOfAgency.pdf) (Matthew William Fendt, Brent Harrison, Stephen G. Ware, Rogelio E. Cardona-Rivera, David L. Roberts, 2012). An experiment on how much of the feeling of agency comes from a response and how much from real branches.

Shipped games:

- **Baldur's Gate 3**: Put a scene template with standard staging, cameras and later lights between the dialogue file and the timeline, so hand work goes only to the nodes that need something of their own. [Larian Cinematics: A Top-Down Look at Our Bottom-Up Approach in 'Baldur's Gate 3'](https://www.youtube.com/watch?v=MdmY9Mt-vz8)
