# After launch

Also called: long tail, update visibility round, seasonal sale, steam bundle, post-launch support, live updates, sales decay, end of support.

Give people a reason to come back, and know when the work stops paying. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/after-launch-sales/

## Symptoms

- sales fell off a cliff after launch
- should I keep updating my game or move on
- when should I use my update visibility rounds
- our update did not bring any sales
- how much will my game sell in its second year

## Use it when

From the second week after release until you decide to stop. Content updates suit games people replay or play together. For a short story game, fixes, sales, translations and new platforms usually make more sense than extra content.

## Not when

Do not credit an update with copies sold by a discount on the same day. Do not apply the median multiplier to a very small launch without saying the sample excluded those. Do not promise future content, start a discount or visibility round, or change a price without the person’s decision.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- week one: the size that everything later multiplies
- sales calendar: how many times wishlisters are reminded
- discount depth: more copies, less money each, fewer steps left
- updates: reasons to return and new creator videos
- timing: whether an update and a discount land together
- bundles: other games’ owners meet yours
- new platforms and languages: people who could not buy before
- genre: co-op games keep selling longer in the 2026 estimates
- stopping rule: when the hours go to the next game

## Shipping bar

What a shipped version does that a first working version leaves out: Discounts deepen in steps over a year or more, and the large ones land with a content update, so each event gives owners and newcomers a reason to look.

Signs of the first-try version, to look for in a render or a run:
- A 50% or 75% discount weeks after launch
- The base game and its extra content go on sale in different weeks

From [Discounting (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/discounts).

## Targets and checks

Check each planned discount against the release, price-increase and 30-day cooldowns. Confirm that each visibility round has a real update and an announcement less than 30 days old, and does not run into a seasonal sale. For each past event, show the baseline, the extra copies and the other events of that week. Load a save from the launch build in every update.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Help plan the first two years after release. Read the store’s current discount, wishlist-email and visibility-round rules on its own pages and note the date read. From the person’s sales export, plot copies and revenue by week and mark every update, discount, video and festival. For each event, measure the extra copies over the average of the four weeks before it, and state what else happened at the same time. Compare money kept with the hours spent. Propose a calendar that respects cooldowns and pairs large updates with discounts. Write patch notes from the real changes, opening with what a newcomer gains. Draft a stopping rule. The person sets prices and discounts, starts rounds, creates bundles and publishes posts.

- **Unity:** Keep a release branch on the exact editor and package versions you shipped, so that a small fix two years later does not become an engine upgrade.
- **Unreal:** Archive the engine version, plugins and symbols of each public build, and test new content against saves from the oldest version still in use.
- **Godot:** Tag the project and store the matching export templates for every release, and load old user:// saves before shipping an update.

## Traps

Judging the whole game by week three. Using all five visibility rounds on small patches. Reaching 75% off within months, which tells early buyers they paid too much. Raising the price just before a sale, which blocks discounts for 30 days. Announcing an update without a post a newcomer can understand. Promising a year of content before knowing whether anybody plays. Disappearing without a last word when you stop.

## In VR

Headset and runtime updates can break an old game, so schedule a short test on current devices even after content work stops.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [What ‘long tail’ should you expect for your PC game in 2026?](https://newsletter.gamediscover.co/p/what-long-tail-should-you-expect) (Simon Carless, GameDiscoverCo, 2026). Median multiples of week one for about 5,000 games, split by price, size and co-op. These are estimates, not store data.
- [Update Visibility Rounds (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/visibility/update_rounds) (Valve). Five rounds, up to 30 days or a million impressions each, and why a seasonal sale swallows part of one.
- [Discounting (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/discounts) (Valve). The cooldowns, the limits and Valve’s advice to deepen discounts slowly and pair them with updates.
- [Bundles (Steamworks Documentation)](https://partner.steamgames.com/doc/store/application/bundles) (Valve). How a complete-the-set bundle charges people only for what they do not own.
- [Upcoming Steam Events (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/upcoming_events) (Valve). Dates of the seasonal sales, open to games released at least 30 days before, and of the themed ones.
- [Wishlists (Steamworks documentation)](https://partner.steamgames.com/doc/marketing/wishlist) (Valve). What triggers an email to wishlisters, and the two weeks of silence after each one.
- [Lessons Learned: Lost Ember Post Mortem, Part Four](https://www.mooneyestudios.com/news/games/lostember/lessons-learned-lost-ember-post-mortem-part-four/) (Mooneye Studios, 2022). Copies after one week, one year and two years, with the costs, from the studio itself.
- [[Post Mortem - 1 year later]: I managed to ship 6000 copies to stay in business](https://www.gamedeveloper.com/business/-post-mortem---1-year-later-i-managed-to-ship-6000-copies-to-stay-in-business) (Constantin Bacioiu, 2018). A tiny launch that grew, by a developer open about how much of it was luck.
- [Winter Falling: Steam EA Postmortem](https://rarykos.substack.com/p/winter-falling-steam-ea-postmortem) (Arkadiusz Rebacz, 2025). A weak tail in plain words, and what two and a half years on sale paid one person.
- [Data Deep Dive: ‘Meteorfall: Krumit’s Tale’ on Steam](https://www.gamedeveloper.com/business/data-deep-dive-meteorfall-krumit-s-tale-on-steam) (Eric Farraro, Slothwerks). Two visibility rounds with modest bumps, next to larger ones from a streamer and version 1.0.

Shipped games:

- **Clash Royale**: Let levels scale only damage and hit points so interactions hold, give every card a moment and a counter, change old cards by small stat steps about monthly, and judge them by use rate, win rate and your own play. [Balancing Cards in Clash Royale](https://www.youtube.com/watch?v=bHLQQh8Ctu4)
