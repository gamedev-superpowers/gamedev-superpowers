# Showing what will happen next

Also called: intent system, telegraphed attacks, input randomness, output randomness, perfect information, deterministic combat, preview, forecast.

When the player can see the next move. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/showing-enemy-intent/

## Symptoms

- players say the game is unfair or random
- players cannot tell why they took damage
- turns are spent guessing
- players stop planning and attack whatever is nearest
- the preview shows one thing and another happens

## Use it when

Turn-based tactics, deck-builders and any game where planning is the fun and a lost fight should be explainable. Real-time games use the same idea with a wind-up pose or a ground marker, which telegraphing covers. It fits less where bluffing or reading a hidden opponent is the point, as in poker or fog-of-war strategy.

## Not when

Do not reveal everything where the fun is bluffing or reading a hidden opponent. Do not add intent icons to real-time combat in place of readable wind-ups.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- how much is shown: target only, or target, damage and order
- how far ahead: one turn or several
- number of enemies: difficulty and reading load
- player movement and push tools: how many answers exist
- what stays random before the turn: replay variety
- what can be targeted: a static objective stops players just walking away

## Shipping bar

What a shipped version does that a first working version leaves out: Every enemy's next attack is known before the player acts, and there is something to defend that cannot step aside, so dodging alone does not answer a threat.

Signs of the first-try version, to look for in a render or a run:
- intent icons with no number or target
- the player can dodge every attack by moving away
- tooltips that need paragraphs
- results that differ from the preview

From [Reimagining failure in strategy game design in Into the Breach](https://www.gamedeveloper.com/design/reimagining-failure-in-strategy-game-design-in-i-into-the-breach-i-).

## Targets and checks

Automated test: for thousands of random boards, the resolved target, tile and damage equal what was displayed, after any legal player move. In a playtest, ask before resolving 'what will happen?' and count wrong answers. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

In turn-based or plan-then-resolve combat, have each enemy commit to its action before the player's turn and draw it on the board: who or where it hits, the amount, and the order of resolution. Resolve exactly what was shown against the board as the player left it; never re-roll. Keep the warnings readable by capping enemies on screen and giving each effect an icon plus a hover preview. Move randomness to before the decision (spawns, hands, maps).

- **Unity:** Store intents as data before the player turn; draw them with LineRenderer or a marker prefab per tile, and resolve from the same data.
- **Unreal:** Store intents on the enemy before the player turn; show them with Decal Actors or a widget component, and resolve from the same data.
- **Godot:** Keep an intent Resource per enemy; draw arrows with Line2D and use AStarGrid2D for move previews, resolving from the same data.

## Traps

Showing the intent and then resolving something else because the board changed. Showing damage without saying who it hits. Icons that need a manual. Filling the board with so many warnings that reading them is the whole turn. Keeping every number visible and every option safe, so the best move is obvious.

## In VR

Put intent on the world next to the enemy at a readable size, not on a head-locked panel; check it can be read from the seated position.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Road to the IGF: Subset Games' Into the Breach](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-) (Joel Couture, with Justin Ma, 2018). Why Subset telegraphs attacks, and how one extra enemy changes a fight.
- [Reimagining failure in strategy game design in Into the Breach](https://www.gamedeveloper.com/design/reimagining-failure-in-strategy-game-design-in-i-into-the-breach-i-) (Game Developer). Once every attack was known, dodging was trivial, so the cities became the target.
- [Into the Breach dev on UI design: 'Sacrifice cool ideas for the sake of clarity every time'](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-) (Game Developer, 2018). Weapons were cut when their effect could not be shown.
- ['Into the Breach' Design Postmortem](https://www.gdcvault.com/play/1025772/) (Matthew Davis (Subset Games), 2019). The design history, including how much randomness to keep.
- [Randomness and Game Design](https://www.gamedeveloper.com/design/randomness-and-game-design) (Keith Burgun, 2014). Input and output randomness, the distinction behind showing intent.
- [Slay the Spire](https://en.wikipedia.org/wiki/Slay_the_Spire) (Wikipedia contributors). The development section follows the intent system through its versions, with its interview sources.

Shipped games:

- **Into the Breach**: Let one rule dictate the rest: enemies attack buildings that cannot move, pushing matters more than killing, weapons are only those the screen can explain, and upgrade systems that the combat cannot carry are cut. [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM)
- **Slay the Spire**: Aim for every card to have a place, not equal strength; send data from every finished run to your own server, question what inflates it, and ship changes often enough to see their effect. [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0)
