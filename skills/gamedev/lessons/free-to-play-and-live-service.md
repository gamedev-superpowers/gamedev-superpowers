# Free-to-play and live service

Also called: free-to-play, live service, live ops, retention, season pass, virtual currency, loot box, receipt validation, cohort, sunset, free game, F2P, skins, cosmetics, microtransactions, in-app purchases, battle pass, in-game shop, gacha, monetization.

The launch is where the bill starts. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/free-to-play-and-live-service/

## Symptoms

- players return for a week and leave
- the team cannot make content as fast as players use it
- a store or rating board rejects or re-rates the build over random items
- refund requests and complaints about what a purchase gave
- server costs outlast the income
- players lose everything they bought when servers close
- should my game be free or paid
- sell skins or cosmetics
- add in-app purchases or a battle pass
- make money from a free game
- keep a game going with updates and seasons
- shut down an online game

## Use it when

Use it before choosing how the game earns, because the answer changes the design, the schedule and the servers. Choose it when the game gives a reason to return for months and the team can keep feeding it. A story that ends is usually better sold once. Early access and After-launch sales have their own lessons.

## Not when

Do not add purchases the client can grant itself, do not quote a legal rule without its country and date, do not use timers or layered currencies to hide cost, and do not promise a game will stay online.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- reason to return: goals, social ties, new content
- first session experience
- content pace against team size
- what is sold and whether it is random
- audience age and markets
- running cost per month
- what survives a shutdown

## Targets and checks

For each item sold: real price visible, what is received, odds when random, refund path, age handling per market and behavior at shutdown. A purchase with a forged or repeated receipt grants nothing.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When asked to add purchases, a season, currency or random items, or to run or close a live game, first get the platforms, countries, target age, what is sold, who validates purchases, team size, content pace and monthly cost. Check each store's current page and each market's current rule, and report them with dates. Validate purchases and grant items on the server, show the real-money price next to any currency price, show odds before a random purchase, and write down what happens to purchases and saves at shutdown. Say which points need a lawyer.

- **Unity:** The In App Purchasing package handles store purchases; validate receipts before granting. Keep prices, odds and seasons in data that can change without a new build, for example Remote Config.
- **Unreal:** The Online Subsystem exposes store and purchase interfaces per platform. Keep shop contents and season dates in server data, and grant items only from the server.
- **Godot:** Store purchases come from platform plugins, not the engine core. Check that the plugin for each target store is maintained before designing around it.

## Traps

Designing the shop after the game. Counting launch players as lasting players. Promising a content pace the team has never produced. Hiding the real price behind two currencies. Treating one country's rule as every country's. Building so that no part of the game runs without your servers.

## In VR

Headset stores have their own purchase and age rules. Read them before adding currency or random items.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lessons Learned in the Trenches: Developing Games as a Service](https://www.youtube.com/watch?v=uv3vojrMbV0) (Richard Vogel, 2019, 10:00, 25:57). A developer of several online games on update pace, closed betas and the load on a live team.
- [Beyond Games as a Service with Live Ops](https://www.youtube.com/watch?v=I7755b0nY0I) (Crystin Cox, 2020, 19:51, 34:20). Planning live operations from pre-production, and improving retention by testing changes.
- ['Make a private hosted version of your game': Knockout City dev's top tip for studios shutting down a live service game is to give players the keys](https://www.pcgamer.com/knockout-city-sunset-gdc-talk) (Tyler Wilde, 2024). How one studio closed a live game and what it removed from the version players can host.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (Apple, 2026, 3.1.1). One store's rules on odds, in-app currency and restoring purchases.
- [Steam Refunds](https://store.steampowered.com/steam_refunds/) (Valve, Refunds on In-game Purchases). When an in-game purchase can be refunded through Steam.
- [Genshin Impact game developer will be banned from selling lootboxes to teens under 16 without parental consent](https://www.ftc.gov/news-events/news/press-releases/2025/01/genshin-impact-game-developer-will-be-banned-selling-lootboxes-teens-under-16-without-parental) (Federal Trade Commission, 2025). A United States settlement over loot boxes, currencies, odds and children.
- [Lei nº 15.211, de 17 de setembro de 2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm) (Presidência da República (Brazil), 2025). The Brazilian law that bans loot boxes in games for or likely used by children, in Portuguese.
- [Games with loot boxes to get 16+ age rating in Europe under PEGI overhaul](https://www.osborneclarke.com/insights/games-loot-boxes-get-16-plus-age-rating-europe-under-pegi-overhaul) (Osborne Clarke, 2026). The new age rating criteria for spending and return mechanics.
- [QAs on the EU consumer protection authorities joint guidance paper](https://www.reedsmith.com/articles/qas-on-the-eu-consumer-protection-authorities-joint-guidance-paper/) (Reed Smith, 2025). The European principles for virtual currencies, summarized by a law firm.
- [Commission will engage with industry following European Citizens' Initiative on the disabling of videogames by publishers](https://digital-strategy.ec.europa.eu/en/news/commission-will-engage-industry-following-european-citizens-initiative-disabling-videogames) (European Commission, 2026). Where the European Union stood in June 2026 on games that stop working.
