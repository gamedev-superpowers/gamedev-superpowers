# Tactics games

Also called: perfect information, telegraphed attack, deterministic combat, move preview, hit chance, save scumming.

A few actions and a board you can read. The player thinks first, so every surprise has to feel fair. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tactics-games/

## Symptoms

- Players say the enemy did something they could not have known about
- A high hit chance that misses gets reported as a bug
- Players save before each attack and reload until it lands
- Turns take very long because players test every tile by hand
- The best play is to step out of every danger zone and wait
- Some turns have no way to prevent a loss, and players stop trying
- The last few turns are spent hunting a single remaining enemy
- A misclick ends a run
- Players cannot tell which enemy is attacking which unit

## Use it when

Use it when you want the player to stop and think, with no clock on the choice. It fits small squads, small maps and fights that end in a few turns. It is a poor fit when the pleasure is speed, when dozens of units move at once, or when your rules need long explanations that a board cannot show.

## Not when

Do not hide modifiers that work against the player. Do not compute previews with separate code from the real rules. Do not give enemies attack shapes that need a manual to read. Do not let undo rewind an action that revealed new information or rolled dice.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- actions per turn: how many problems must be left unsolved
- enemies per turn: whether a turn is easy, tight or impossible
- intent shown: how far ahead the player can plan
- hit chance: how much a plan can fail through no fault of the player
- hidden help on odds: how often a likely shot fails
- undo rules: what a misclick costs
- turn limit: how long a fight drags after it is decided
- board size: how often units can simply get out of reach
- immovable objectives: whether stepping aside is enough

## Shipping bar

What a shipped version does that a first working version leaves out: Every enemy attack is shown with its target and its type before the player acts, attacks never miss, and weapons that the interface could not describe were left out.

Signs of the first-try version, to look for in a render or a run:
- An enemy attack whose target or effect is not drawn on the board
- A preview that leaves out a push, a chain hit or damage to a building
- No way to take back a move before the unit has acted
- A shown hit chance that players treat as certain, with nothing done about it

Measured cost: Subset spent years on the attack icons, and added some as late as three months before release.

From [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM).

## Targets and checks

For every action on a test board, compare the preview with the resolved state; they must match exactly. Run the solver over 100 generated boards and record how many hits the best play still lets through. Reload a save before a chance roll and confirm the result is unchanged. Ask a new player to say what each enemy will do before they move. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a turn-based tactics battle. Start with an 8x8 grid, three player units, two or three attackers and a few objectives that cannot move. Each unit gets one move and one action. Enemies choose a weapon and a direction at the start of the turn, and the board shows where and how they will hit; the intent moves with the enemy when it is pushed. Hovering an action previews its full result, using the same code that resolves it. Let players undo movement until a unit acts, and allow one full turn reset per battle, counted outside the saved state. Write a solver that plays each generated board and reject boards it cannot hold to one hit. Cap battles at about five turns. Add chance only after the deterministic version is fun.

- **Unity:** Use a Tilemap for the board and ScriptableObjects for unit and ability data. Keep battle state in plain C# classes so a preview can copy it, and save Random.state with the game.
- **Unreal:** Hold abilities in Data Assets and keep battle state in a struct you can copy for previews and undo. Draw tile highlights with instanced static meshes and seed chance with FRandomStream.
- **Godot:** Use TileMapLayer for the board, AStarGrid2D for movement paths and Resources for unit and ability data. Store the RandomNumberGenerator seed and state in the save.

## Traps

A rule the player meets only after it hurts them: show the result before the move is spent. A turn that cannot be saved: Subset added a small random chance for a building to survive a hit, so that ending a lost-looking turn still held some hope. A pilot skill that raised this chance annoyed players, and Davis would now almost hide it. Odds that are printed and then rolled raw: Sid Meier told GDC of Civilization players who lost a 3 to 1 battle and felt something was wrong. Reloading until a shot lands: in Civilization Revolution the random number was saved with the game, so the same battle gave the same result.

## Build it in this order

1. The board, three units, one shove and buildings that cannot move, on paper or in gray boxes. Done when testers find a shove that solves two problems.
2. Enemy intents, drawn first and then carried out by the same code as the preview.
3. Undo and one turn reset. Done when the state after a reset equals the saved one in every field.
4. A solver that plays each new board and rejects those it cannot hold to one hit.
5. A battle of five turns with health for the city. Done when testers lose and can say which move did it.
6. More weapons, one at a time. Drop each one that a new tester cannot read. Dice come last, if at all.

## In VR

A tabletop board at arm's length suits VR. Put intent arrows and previews on the board, where a leaning player can follow them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM) (Matthew Davis (Subset Games), 2019, 13:46 no hit chance, 15:18 why telegraphs broke the old threat game, 21:22 lost turns, 25:11 the interface). A maker walks through what each system had to become once every attack was shown.
- [Sid Meier's Psychology of Game Design](https://www.youtube.com/watch?v=MtzCLd93SyU) (Sid Meier (Firaxis), 2010, 19:48 to 24:25 on combat odds, 42:08 on saving and reloading). Shows with examples how players read odds, and what the team changed in response.
- [My Elephant in the Room: An 'Old World' Postmortem](https://www.youtube.com/watch?v=VXH9_d_pDa4) (Soren Johnson (Mohawk Games), 2022, 9:09 to 10:00). The case for unlimited undo, and why it needs combat without dice.
- [Jake Solomon explains the careful use of randomness in XCOM 2](https://www.gamedeveloper.com/design/jake-solomon-explains-the-careful-use-of-randomness-in-i-xcom-2-i-) (Game Developer, 2016, the section on missed shots). The lead designer says plainly that the shown number and the used number differ.
- [Aftermath: XCOM: Enemy Unknown Interview with Jake Solomon](https://gamingbolt.com/aftermath-xcom-enemy-unknown-interview-with-jake-solomon) (GamingBolt, the answer on time units and the move-action system). Explains why XCOM dropped detailed action points for a move and an action.
- [Tactical Breach Wizards shows how strategy games can tickle the funny bone](https://gamedeveloper.com/design/tactical-breach-wizards-shows-how-strategy-games-can-tickle-the-funny-bone) (Game Developer, the sections on previews and on saving game states). Tom Francis on free rewinds, why previews were still needed, and what undo costs to build.
- [Into the Breach dev on UI design: 'Sacrifice cool ideas for the sake of clarity every time'](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-) (Game Developer, 2018, the whole short article). Justin Ma on cutting weapons that could not be shown clearly.
- [Into the Breach: Interface - Battle Map](https://gamepressure.com/into-the-breach/interface-battle-map/zcaa73) (Gamepressure, the items Undo Move and Reset Turn). Lists the undo and reset rules of the shipped game, button by button.
