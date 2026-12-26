# Deckbuilders

Also called: deckbuilder, deck building, card game, roguelike deckbuilder, draw pile, discard pile, energy, mana, deck thinning, card removal, card synergy, infinite combo.

Every card you take changes how often you see the others. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/deckbuilders/

## Symptoms

- decks get worse the more cards the player takes
- one combination wins every run
- the game freezes when two cards trigger each other
- some cards are never picked
- a card looks overpowered in the statistics but weak in play
- the same seed gives a different shuffle after an unrelated change

## Use it when

When you want each run to grow a different engine and the player to weigh a choice now against the deck later. It fits turn-based combat and economy games. It fits poorly when players must count on a specific answer at a specific moment: a shuffled pile cannot promise that, so give it a fixed ability instead.

## Not when

Do not balance cards one at a time by cost formula and expect combinations to follow. Do not remove every strong combination: rare, hard-to-assemble power is a reward in a single-player game, while the same combination in a competitive game has a victim. Do not use a deck where a few fixed abilities with cooldowns would do; shuffling adds luck and reading that must pay for themselves.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- hand size and draw: how reliably the engine appears
- energy per turn: how much of a hand can be used
- card removal and skipping: how sharp a deck can get
- rarity and offer rules: how often combinations assemble
- starting deck: what the player wants to leave behind
- enemy design: which strategies are punished

## Shipping bar

What a shipped version does that a first working version leaves out: Cards are data whose effects combine, rewards can be skipped and cards removed, pick rate and presence in winning runs are tracked per card and can be filtered by context, and infinite loops are rare on purpose.

Signs of the first-try version, to look for in a render or a run:
- every reward must be taken
- the same five cards in every winning deck
- a turn that never ends

Measured cost: Mega Crit ran their own metrics server from early prototypes, with at least 90 graphs by the time of the interview.

From [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder).

## Targets and checks

Test that draw, discard, reshuffle and exhaust keep the total card count constant over 1,000 random turns. Replay a seed and compare the logs. Simulate the starting deck and each archetype for at least 1,000 fights and report win rate, turns per fight and turns with no playable card. Search for loops: play until the turn limit with every pair of draw or energy cards and flag any that does not end. Watch a new player read a hand and time the first turn. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep cards as data: id, cost, tags, and a list of small effects that a resolver applies in order; the UI reads the same data. Model draw pile, hand, discard and exhaust as lists of card instances (instance id separate from card id). Shuffle only when a draw finds the pile empty, with a seeded generator used only for the deck. Give a way to remove cards and always allow skipping a reward. Set a hard limit on cards resolved per turn or detect a repeated state, so a loop cannot hang the game. Log every offer, pick, removal and result with the floor it happened on. Build a headless runner that plays turns with a simple bot, so a new card can be tried thousands of times with the existing ones.

- **Unity:** ScriptableObject per card for data, with a list of serialized effect objects; keep the runtime card as a plain instance so upgrades do not write into the asset.
- **Unreal:** PrimaryDataAsset or a DataTable row per card; keep per-run changes in a separate struct, not on the asset.
- **Godot:** A custom Resource per card with an Array of effect Resources; call duplicate() on anything a run changes. RandomNumberGenerator with its own seed for the deck.

## Traps

Offering rewards that cannot be refused, so every deck bloats. Writing each card as its own class, so a new combination needs new code. Reading win rate by card without asking when players get it: a card handed out late in a winning run looks strong. Tuning to the averages of your two most devoted testers. Cards that draw and refund their own cost, which soon loop forever.

## In VR

Hold the hand as a fan on the off hand and read one card by bringing it closer. Keep card text large and short, since a full hand of paragraphs cannot be read in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0) (Anthony Giovannetti (Mega Crit Games), 2019, Goals from minute 3, data traps from minute 10). What balance meant for a single-player deckbuilder, the combinations left in on purpose, and two ways the data misled.
- [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder) (Game Developer, 2018). Pick rate and presence in winning decks as the two numbers to watch, and a card buff that went infinite.
- [The Secret History of Dominion](https://dominionstrategy.com/2013/06/24/the-secret-history-of-dominion/) (Donald X. Vaccarino, 2013). The designer's own account: the starting deck, costs tested with dice on the piles, and attacks that were broken or unpopular.
- [Designing Race for the Galaxy: Making a Strategic Card Game](https://www.youtube.com/watch?v=JcyyeAww2wc) (Tom Lehmann, 2018, Opportunity cost from minute 10). Cards that are also the money, so each play costs another option, set against a mana system.
- [Board Game Design Day: Balancing Mechanics for Your Card Game's Unique Power Curve](https://www.youtube.com/watch?v=ul1MSQ8aW00) (Dylan Mayo (The Pokemon Company), 2018, From minute 11). How the resource system bends what a card at each cost is worth, comparing several shipped card games.
- [Balatro Interview: LocalThunk](https://rogueliker.com/balatro-interview/) (Rogueliker, 2024). A developer on balancing: a card that is too good crowds out the strategies beside it, and most fixes are one number.

Shipped games:

- **Balatro**: Dress a new system in a theme people already know, put a hobby project down when the drive goes, and limit a demo by its content instead of its rounds. [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh)
- **Clash Royale**: Let levels scale only damage and hit points so interactions hold, give every card a moment and a counter, change old cards by small stat steps about monthly, and judge them by use rate, win rate and your own play. [Balancing Cards in Clash Royale](https://www.youtube.com/watch?v=bHLQQh8Ctu4)
- **Hearthstone**: Remove each rule and check whether depth goes with it: cut phases, resource cards and tapping, keep summoning sickness, and add one cheap class power to restore choices. [Hearthstone: 10 Bits Of Design Wisdom](https://www.youtube.com/watch?v=pyjDMPTgxxk)
- **Slay the Spire**: Aim for every card to have a place, not equal strength; send data from every finished run to your own server, question what inflates it, and ship changes often enough to see their effect. [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0)
