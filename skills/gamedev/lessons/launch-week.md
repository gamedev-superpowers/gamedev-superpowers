# Launch week

Also called: launch week, release checklist, first week sales, wishlist conversion, refund rate, launch discount, hotfix, day one patch.

Prepare the week before it starts, then read it one day at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/launch-week/

## Symptoms

- how many copies will I sell from my wishlists
- we launch next week and I do not know what is missing
- launch day sales are much lower than expected
- our refund rate looks high
- a crash is all over the first reviews
- sales dropped by half on day two

## Use it when

For any paid release, early access included, from about six weeks before the date until two weeks after it. A free game or a very small release can use the same checklist without the sales forecast. If the build still crashes or the page is not approved, move the date first: on Steam you can do that yourself until two weeks before it.

## Not when

Do not present a ratio as a prediction, and never quote one without its source and spread. Do not add an in-game request for store reviews. Do not ship a large refactor during the week, and do not publish, discount, email or answer reviews on your own.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- wishlists: how many people are told at launch
- fit of the wishlists: whether they want this game or only liked one clip
- price and launch discount: conversion against income for each copy
- release date: what else comes out that week
- build quality: refunds, reviews and support load
- first two hours: Steam refunds games played for less than that
- creators and press: traffic that does not come from the store
- speed of fixes: whether early complaints are still true on day three

## Targets and checks

From a non-developer account, buy or redeem the game, install it, play the first hour, save and reload. Confirm that the version shown matches the uploaded build. Load a save from each earlier public build. Check that review approval, release date and launch discount are all in place before the two-week lock. Each day, compare actual copies with the three forecasts and write down the difference.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Help prepare a release week. Read the store’s current rules for review, release dates and launch discounts on its own pages and note the date read. Build a dated checklist backwards from the release date, with an owner for each line. Install the release build on a clean machine or account and run it as a buyer: start, play, save, quit, reload, uninstall. Calculate three forecasts from the person’s own wishlist count and label the ratio’s source. Prepare a daily sheet with copies, refunds, new wishlists, reviews, crash rate and top complaints. Draft posts, emails and support replies. Keep a rollback build ready and test that it loads saves made by the newer one. The person presses release, sets prices and discounts, and sends or posts every message.

- **Unity:** Make the release build from a clean checkout with Development Build off, show Application.version in the menu, and keep the symbols so that IL2CPP crash reports can be read.
- **Unreal:** Package the Shipping configuration, archive its debug symbols for every public build, and open the packaged build on a machine without the editor.
- **Godot:** Export with the release template, not the debug one, put the version from project settings in the menu, and run the exported file on a computer without Godot.

## Traps

Spending the middle forecast before it arrives. Submitting for review in the last week. Shipping a large untested patch on day two, which can break everyone’s saves. Asking for a review inside the game, which Steam’s rules forbid. Hoping for a second discount to rescue the week: after the launch discount, Steam allows no other for 30 days. Arguing with a bad review instead of fixing what it describes.

## In VR

Test the release build on every headset the page lists, with a fresh account and default comfort settings. Discomfort in the first minutes is an easy reason for a refund.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Release Process](https://partner.steamgames.com/doc/store/releasing) (Valve). The two reviews, the two weeks a page must be public, and the button that only you can press.
- [Release Dates (Steamworks Documentation)](https://partner.steamgames.com/doc/store/release_dates) (Valve). You can move the date yourself until two weeks before it, and Valve advises against weekends.
- [Best Practices, Marketing (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/bestpractices) (Valve). Launch day as the starting line, a team ready for surprises, and distance from big releases.
- [Visibility on Steam](https://partner.steamgames.com/doc/marketing/visibility) (Valve, Steamworks). Which lists a new game can appear in and what does not count, such as page traffic and conversion rate.
- [The state of Steam wishlist ‘conversions’: 2024-2025](https://newsletter.gamediscover.co/p/the-state-of-steam-wishlist-conversions) (Simon Carless, GameDiscoverCo, 2025). Estimated medians of 0.15 and 0.10 copies per wishlist, with a clear warning about a spread of 10 to 20 times.
- [Data Deep Dive: ‘Meteorfall: Krumit’s Tale’ on Steam](https://www.gamedeveloper.com/business/data-deep-dive-meteorfall-krumit-s-tale-on-steam) (Eric Farraro, Slothwerks). A developer’s own first week: 1,165 copies from about 1,400 wishlists, with 370 of them on day one.
- [Instruments Of Destruction’s ‘build & smash’ launch - deconstructed](https://www.gamedeveloper.com/game-platforms/instruments-of-destruction-s-build-smash-launch---deconstructed) (Simon Carless, with Luke Schneider, 2022). A close look at one month: 40,432 wishlists, 11,167 copies in week one and 16% refunded.
- [Deconstructing the underwhelming launch of a automation builder game](https://howtomarketagame.com/2023/10/31/deconstructing-the-underwhelming-launch-of-a-automation-builder-game/) (Chris Zukowski, How To Market A Game, 2023). The low end, with the team’s permission: Forge Industry sold 104 copies in its first week.
- [What is the post launch Discovery Queue](https://howtomarketagame.com/2025/02/19/what-is-the-post-launch-discovery-queue/) (Chris Zukowski, How To Market A Game, 2025). Daily traffic from a survey of 75 launches, where stronger and weaker sellers separate around day three.
- [Dev says Steam bug ruined “more than 10 years” of work and tanked their game’s 1.0 launch](https://www.gamesradar.com/games/action/dev-says-steam-bug-ruined-more-than-10-years-of-work-and-tanked-their-games-1-0-launch-valve-says-oops-and-offers-a-daily-deal-slot-to-help-make-up-for-lost-visibility) (Austin Wood, GamesRadar+, 2025). Planet Centauri’s missing launch emails, in the developer’s and Valve’s words.
- [Real data: how CloverPit hit 750k sales in 2 weeks](https://newsletter.gamediscover.co/p/real-data-how-cloverpit-hit-750k) (Simon Carless, GameDiscoverCo, 2025). A refund rate of 6.4% next to the 9.5% median the newsletter found in its own survey.
- [Lessons Learned: Lost Ember Post Mortem, Part Four](https://www.mooneyestudios.com/news/games/lostember/lessons-learned-lost-ember-post-mortem-part-four/) (Mooneye Studios, 2022). The fourth dot in the demo: 17,000 copies on Steam in week one from 100,000 wishlists, below what the studio expected.
- [Updates to the Pre-Release Review Process](https://steamcommunity.com/groups/steamworks/announcements/detail/696528162820984746) (Valve, 2026). How long build reviews took in November 2026, and that much of the wait came from games that had to be reviewed twice.
  - Verified fact: Valve aims for 3 to 5 business days and wrote on 3 November 2026 that reviews were taking up to 12 business days.
