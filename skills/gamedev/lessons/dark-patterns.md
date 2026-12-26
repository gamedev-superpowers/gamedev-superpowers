# Dark patterns

Also called: dark pattern, virtual currency obfuscation, pay to skip, fake scarcity, confirmshaming, nagging, loot box, play by appointment, consent, COPPA, PEGI.

When the design works against the player. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dark-patterns/

## Symptoms

- players report purchases they did not mean to make
- parents ask for refunds
- players say they feel forced to log in
- currency bundles never match item prices
- a store review or rating board flags the game

## Use it when

Before you add a shop, a currency, a streak, a timed offer, an energy limit or anything sold to players who may be children. Run it as a review with someone who did not design the feature: they see the trick faster than the author does.

## Not when

Do not remove demanding rules players opted into, such as permadeath, or honest surprises in fiction: the test is interest and consent, not difficulty. Do not present this audit as legal advice.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- price presentation: whether cost is understood
- number of currencies and bundle sizes: leftovers that push another purchase
- button placement and defaults: accidental purchases
- timers and limits: pressure to decide
- daily and streak penalties: whether absence is punished
- social requests: whether friends are used as currency
- age gate and parental consent: who can spend

## Targets and checks

Click through the store as a new player: every paid action shows the price in money and needs a second deliberate step; declining once is remembered; no countdown restarts; random items list probabilities that sum to 100%; a child account cannot buy without consent. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Audit every place the game asks for money, time, contacts or data. For each, write what the player understands they are agreeing to and what actually happens. Fix anything that differs: show real-money prices beside virtual currency, show odds before a random purchase, separate buy buttons from play buttons and confirm, make cancelling and saying no as easy as yes, and drop timers that are not real. If the audience can include children, default purchases and open chat to off. Report what you changed and what you left for the user to decide, and say that legal review is needed for their markets.

- **Unity:** Unity IAP for purchases; show the localized price from the store product, and add your own confirm screen before spending virtual currency.
- **Unreal:** Online Subsystem Store and Purchase interfaces; show the store's price string and confirm before spending.
- **Godot:** Use the platform billing plugin for real money; a ConfirmationDialog before spending virtual currency, with the cost in money beside it.

## Traps

Currency bundles that leave a remainder you can only spend by buying more. A timer that resets for every player. Putting the buy button where the jump button was a second ago. Calling a mechanic harmless because every other game does it. Treating a player who did consent, as in a punishing hardcore mode, the same as one who was tricked.

## In VR

A hand passing through a buy button must not buy: require a deliberate, separate gesture and a confirmation, and never use proximity or gaze alone.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dark Patterns in the Design of Games](http://www.fdg2013.org/program/papers/paper06_zagal_etal.pdf) (José P. Zagal, Staffan Björk, Chris Lewis, 2013). The definition that separates a dark pattern from a hard or deceptive design, with temporal, monetary and social examples.
- [Deceptive patterns: types](https://www.deceptive.design/types) (Deceptive Patterns). A named list from interface design to check a shop or a sign-up screen against.
- [DarkPattern.games](https://darkpattern.games/) (DarkPattern.games). A catalog aimed at mobile games, sorted into temporal, social, monetary and psychological patterns.
- [Key principles on in-game virtual currencies](https://commission.europa.eu/document/download/8af13e88-6540-436c-b137-9853e7fe866a_en?filename=Key%20principles%20on%20in-game%20virtual%20currencies.pdf) (Consumer Protection Cooperation Network, 2025). What European consumer authorities expect of prices, currencies and children.
- [FTC finalizes order requiring Fortnite maker Epic Games to pay $245 million for tricking users into making unwanted charges](https://www.ftc.gov/news-events/news/press-releases/2023/03/ftc-finalizes-order-requiring-fortnite-maker-epic-games-pay-245-million-tricking-users-making) (Federal Trade Commission, 2023). Button layout and one-press buying treated as unlawful.
- [Genshin Impact game developer will be banned from selling lootboxes to teens under 16 without parental consent](https://www.ftc.gov/news-events/news/press-releases/2025/01/genshin-impact-game-developer-will-be-banned-selling-lootboxes-teens-under-16-without-parental) (Federal Trade Commission, 2025). Layered currencies and undisclosed odds in a proposed settlement.
- [PEGI expands age rating criteria with interactive risk categories](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories) (PEGI, 2026). How timed offers, paid random items and daily play rewards now raise a European age rating.
