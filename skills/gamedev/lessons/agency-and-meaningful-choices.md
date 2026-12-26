# Agency and meaningful choices

Also called: agency, meaningful choice, interesting decisions, dominant strategy, trade-off, perceivable consequence, intention, fake choice, illusion of choice, player choice, dialogue choices, branching.

A choice counts when you can weigh the options and see what yours changed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/agency-and-meaningful-choices/

## Symptoms

- players always pick the same option
- choices feel like they don't matter
- every dialogue option leads to the same line
- players stop reading the options
- one build or weapon dominates
- players reload to undo a choice they didn't understand

## Use it when

Use it when players stop reading options, when one build or weapon takes over, and before adding a branch, a skill tree or a dialogue wheel. Choices made to express yourself, such as a name or a color, have their own value and need no better or worse answer.

## Not when

Don't attach consequences to choices meant for expression, and don't flatten every option to the same value. A linear puzzle, a rhythm game or a straight story needs clear execution more than branches, and in a game about finding the one best line a dominant answer is what the player is there to find.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- information before: whether the player can compare the options
- cost and trade-off: what is given up
- situation: whether the best option changes with the state
- feedback after: whether the result is noticed and traced to the choice
- persistence: how long the result lasts and whether it can be undone
- number and pace of choices: decision load

## Shipping bar

What a shipped version does that a first working version leaves out: Mega Crit recorded the decisions players made in Slay the Spire on a metrics server from the prototype on: how often each card was picked when offered and over what, how often it appeared in winning decks, and the damage taken by players who used it. A card almost never picked counts as not being in the game, and one that wins too often as overpowered.

Signs of the first-try version, to look for in a render or a run:
- Only what was used is recorded, not what was offered and passed over
- An option nobody picks has survived several builds
- Balance is argued from the designers' own playstyle

From [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder).

## Targets and checks

Script representative situations, play each option in each, and report which wins where: an option that wins everywhere or nowhere fails. In playtests record offered and picked at each choice point, and ask players right after a choice what they expected and what changed.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each decision the player makes often, write what they know at that moment, what each option gives and costs, which situations make each option the better one, and how the game shows the result. Change rules or numbers so no option wins in every situation, record offered and picked options, and answer the choice at once with feedback that names what it did. Where an option is for expression, present it as that and don't imply it changes the outcome.

- **Unity:** Keep option costs and effects in ScriptableObject assets so a Unity Test Framework test can score every option in a set of situations; log offered and picked ids.
- **Unreal:** Keep option data in Data Tables and run an Automation Test Framework test that scores each option across scripted situations; log offers and picks.
- **Godot:** Put options in custom Resource files, run a scoring script with godot --headless --script, and write offers and picks to a file in user://.

## Traps

Options that differ only in wording while claiming to matter. One option that is best everywhere. A consequence that arrives hours later with nothing linking it back. Hiding what an option does, so that picking is a coin toss. Punishing an early, uninformed pick for the rest of the game. Adding branches instead of making the existing ones differ.

## In VR

A choice made with the body (which door to walk through, which hand takes the item) reads as deliberate, so make sure a stray reach or glance cannot commit an irreversible one.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GDC 2012: Sid Meier on how to see games as sets of interesting decisions](https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions) (Leigh Alexander, 2012). Meier's tests for a dull decision, the kinds that hold interest (trade-off, situation, playstyle, time span) and the need to inform and respond.
- [Interesting Decisions](https://www.gdcvault.com/play/1015756/Interesting) (Sid Meier, 2012). The talk itself: which kinds of decision are interesting, and how pacing, information and feedback affect them.
- [Agency Reconsidered](https://www.cs.uky.edu/~sgware/reading/papers/wardripfruin2009agency.pdf) (Noah Wardrip-Fruin, Michael Mateas, Steven Dow, Serdar Sali, 2009). Traces Murray's and Church's ideas and argues agency happens when what players want to do matches what the game's model supports.
- [Formal Abstract Design Tools](https://www.gamedeveloper.com/design/formal-abstract-design-tools) (Doug Church, 1999). Intention and perceivable consequence, worked through Super Mario 64, role-playing, sports and fighting games.
- [Game Developer Column 17: Water Finds a Crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/) (Soren Johnson, 2011). How players find the degenerate strategy and repeat it, with Civilization and Morrowind examples and what to do about it.
- [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder) (Game Developer, 2018). Which choice data a shipped deck-builder records, and how pick rate and win appearances drive card changes.

Shipped games:

- **Darkest Dungeon**: Give stress its own visible meter that breaks into behavior the player cannot fully control, and close the tactics that let players ignore it. [Darkest Dungeon: A Design Postmortem](https://www.youtube.com/watch?v=0IUaGQhlPwo)
- **RimWorld**: Treat the game as a story generator: threaten what characters care about instead of ending the run, make trouble last so events overlap, show little so players fill in intent, and cut what does not touch a character's emotional life. [RimWorld: Contrarian, Ridiculous, and Impossible Game Design Methods](https://www.youtube.com/watch?v=VdqhHKjepiE)
- **80 Days**: Limit what the protagonist can do to other characters: give them their own goals, let them refuse help, and let the player still react, hold an opinion and care. [Forget Protagonists: Writing NPCs with Agency for 80 Days and Beyond](https://www.youtube.com/watch?v=FLtATD6CF0E)
- **Divinity: Original Sin 2**: Give the core story to a very small group, count unfinished placeholder lines, and measure every part of the game before release, because early access data only covers what early access contains. [The Making of Divinity: Original Sin 2](https://www.youtube.com/watch?v=uKwi_5nePZg)
- **Firewatch**: Cut the story into days, treat whatever the player does as part of it, and have characters react to talk and to physical actions, so that paths the designers cannot block still make sense. [Interactive Story Without Challenge Mechanics: The Design of Firewatch](https://www.youtube.com/watch?v=RVFyRV43Ei8)
