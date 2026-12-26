# Rules and game state

Also called: game state, rules, formal system, state transition, legal moves, win condition, classic game model, state space, game definition, rules engine, formal elements.

What the game remembers, and what is allowed to change it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rules-state-and-formal-systems/

## Symptoms

- a saved game behaves differently after loading
- players find a move that should be impossible
- the same rule gives different results in different places
- a rule change breaks something unrelated
- undo leaves something behind
- two clients disagree about what happened

## Use it when

Use it before writing a new mechanic, when a bug report says something impossible happened, when you add save games, undo or multiplayer (each needs the whole state), and when two people on the team describe one rule differently. For a toy with one button, a few notes are enough.

## Not when

Don't build a rules engine or a rule language for a toy, a walking game or a physics playground whose fun is in continuous motion. Don't force continuous simulation into a transition table, and don't rearchitect a working game to fix one rule.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- state: what is remembered, and so which rules can be written at all
- legal actions: what a player may do now, and how much there is to consider
- transitions: what each action changes, where depth and bugs both come from
- goal and end condition: which outcomes are better, and whether play ends
- information: which parts of the state each player can see
- timing: when actions resolve and in what order

## Targets and checks

Write the transition table and check that each row has a test. Run thousands of random legal games without a display and assert the invariants (piece counts, one owner per item, every game ends or reaches a move limit). Save, reload and compare the state, then play one move list twice and assert the same final state.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before writing game logic, write the state and the rules: every object, its attributes, its relations to other objects, each action with its condition and effect, what happens without input, the end conditions and the goal. Keep that state in one plain data structure that rendering and UI only read, and change it only through functions that check legality first. Derive what can be derived, and store history only where a rule reads it (a castling right, a repetition count, a cooldown). Make the transition functions run without a display so tests and bots can play.

- **Unity:** Put authored pieces and tuning in ScriptableObject assets and keep the changing match state in plain serializable C# classes, so a Unity Test Framework test can step the rules in Edit Mode without a scene.
- **Unreal:** Put match state that clients need on an AGameStateBase subclass and keep the rules on the Game Mode, which exists only on the server; test transitions with the Automation Test Framework.
- **Godot:** Define pieces and rules as custom Resource scripts and keep match state in one object that nodes only read; Resource.duplicate_deep() gives a copy for lookahead or undo.

## Traps

Keeping part of the state only in an animation or a timer on screen, so that reloading changes what happens. Forgetting history that a rule reads, such as castling rights or a repeated position. Checking one rule in two places that drift apart. Assuming two things can never share a square until a player manages it. Judging the game from its rule list without playing it.

## In VR

Hands can put objects where no rule listed them: a piece held in the air, two pieces in one slot, a key thrown behind a wall. Decide for each whether the state snaps back, waits or accepts it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Game, the Player, the World: Looking for a Heart of Gameness](https://jesperjuul.net/text/gameplayerworld/) (Jesper Juul, 2003). Readable definition of the classic game: rules, variable outcome, goals, effort. Compares earlier definitions and separates the rules from what stores the state.
- [MDA: A Formal Approach to Game Design and Game Research](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) (Robin Hunicke, Marc LeBlanc, Robert Zubek, 2004). Separates the rules and data (mechanics) from the behavior they produce in play (dynamics) and what the player feels.
- [FIDE Laws of Chess](https://handbook.fide.com/chapter/E012023) (FIDE, 2023). A complete rule set in use. Article 9 shows that two positions are the same only if the same player is to move with the same moves available.
- [Portable Game Notation Specification and Implementation Guide](https://www.saremba.de/chessgml/standards/pgn/pgn-complete.htm) (Steven J. Edwards, 1994). Defines FEN, the six fields that hold a whole chess position, including what the board does not show.
- [Game Description Language](https://en.wikipedia.org/wiki/Game_Description_Language) (Wikipedia contributors, 2026). A game written as initial facts, legal moves, state update, termination and goals, with tic-tac-toe as the example.
- [Designing Baba is You's delightfully innovative rule-writing system](https://www.gamedeveloper.com/design/designing-i-baba-is-you-i-s-delightfully-innovative-rule-writing-system) (John Harris, with Arvi Teikari, 2019). How a shipped game rebuilds its rule table when the words move, resolves contradicting rules, and was caught out by stacked words.
- [State](https://gameprogrammingpatterns.com/state.html) (Robert Nystrom, 2014). Turns states, inputs and transitions into code, starting from the bugs that loose flags cause.
- [Rules of Play: Game Design Fundamentals](https://mitpress.mit.edu/9780262240451/rules-of-play/) (Katie Salen, Eric Zimmerman, 2003, The definition of a game (p. 96, as quoted by Juul)). A system of artificial conflict, defined by rules, with a quantifiable outcome.

Shipped games:

- **Baba Is You**: Re-read the whole level in passes whenever words change, give overriding rules a fixed priority, and design levels so players do not need to know the deep ordering. [Reading the Rules of Baba Is You](https://www.youtube.com/watch?v=Jf5O8S5GiOo)
