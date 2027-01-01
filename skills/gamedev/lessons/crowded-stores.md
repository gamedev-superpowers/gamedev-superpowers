# Crowded stores

Also called: steam releases per year, market saturation, oversupply, ai disclosure, fewer than 10 reviews, discoverability, indiepocalypse, release calendar.

Most new games are barely seen, so look at who you really compete with. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/crowded-stores/

## Symptoms

- too many games come out on Steam
- is it still worth making an indie game
- AI slop is burying my game
- how many Steam games get no reviews
- why does nobody notice my game

## Use it when

When you decide what to build, set expectations with a partner or publisher, choose a launch week, or feel that the numbers in the news make the work pointless. Update the counts before you quote them, because they change every month.

## Not when

Do not present a year that is still running as final, mix trackers in one trend line, or claim that AI caused a game to fail or succeed. Do not call a named game slop. Do not recommend a genre only from its success rate, and do not recommend shipping many small copies to beat the odds.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- genre and tags: which small crowd you are compared with
- first glance: whether the capsule says what the game is
- quality of the first hour: reviews and word of mouth
- playing with friends: each buyer can bring another
- price: what an unknown game may ask
- release week: who else asks for the same players
- audience before launch: how many buy on the first day
- store review queue: submit early, since the wait has grown
- updates: keep the game alive against older rivals

## Targets and checks

Check that every number has a source, a date and a unit, and that sums and percentages recompute. Confirm that compared years had the same time to collect reviews, or say that they did not. Show the capsule among eight current releases with the same tag to someone new for two seconds, and record what they say the game is.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Collect current counts before giving advice: releases for the year, the share with fewer than 10 reviews, the share that discloses AI. For each write the source, the date read, and what is counted (games only, or also demos and DLC). Then narrow to the project: list games of the last full year with its two or three main tags and count how many passed 10, 100 and 1,000 reviews. Name five real rivals and what each offers. Compare the project's capsule, first screenshot and short description with them, and report what a stranger could not tell apart. Present both views on whether more releases hurt, and label them as correlation. Do not estimate the project's sales. Leave genre, price and release date to the person.

- **Unity:** Replace the default icon, splash screen, window title and UI skin before any public build, since they are the first signs of a throwaway project.
- **Unreal:** Replace the default icon, splash, template character and sample materials before capturing anything for the store.
- **Godot:** Replace the default icon, boot splash and theme before exporting, and set the project name shown in the window title.

## Traps

Treating every release as a rival. Comparing this December's games with last year's, when new ones have had weeks to gather reviews. Quoting 11,000 releases a month: that count includes demos and DLC. Reading "discloses AI" as "made by AI", or taking a missing disclosure as proof of none. Picking a genre by its success rate alone. Blaming the flood before a stranger has looked at your page.

## In VR

The VR shelf is smaller but not easier: in Chris Zukowski's 2025 count, 1 of 368 VR games on Steam reached 1,000 reviews. Count the headset's own store separately.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [AI on Steam: how many new games disclose AI content (statistics)](https://www.pcgame.com/steam-ai-statistics) (PCGame.com, 2026, totals read January 1, 2027, and the split by reviews December 24, 2026; the page updates daily and shows the split for the current year only). Counts every Steam release by year, month and number of reviews, and explains how disclosures were read and what is missed.
  - Verified fact: On 1 January 2027: 17,373 releases in 2024 with 2,330 disclosing AI (13.4%), 20,505 in 2025 with 4,935 (24.1%), and 36,577 in 2026 with 16,718 (45.7%).
- [Three years of AI on Steam](https://fragwyz.substack.com/p/three-years-of-ai-on-steam) (Sulka Haro, 2026). A separate census of about 53,600 releases with its method and limits. Games that disclose AI reached 100 reviews at about 55% of the rate of the others.
- [AI flagged games on Steam, Part 2](https://fragwyz.substack.com/p/ai-on-steam-part-2) (Sulka Haro, 2026). Who makes these games, how players rate them and which genres use AI most and least.
- [What the hell happened in 2025?](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/) (Chris Zukowski, 2026). Games that reached 1,000 reviews each year, counted every January, and the rate for each genre with a warning about messy tags.
- [GameDiscoverCo: Most successful new releases on PC and Consoles in 2026](https://gamedevreports.substack.com/p/gamediscoverco-most-successful-new-696) (Dmitriy Byshonkov, GameDev Reports, 2026). Release counts for Steam and the three consoles, and the 10% of playtime that went to new games in Steam Replay.
- [GameDiscoverCo: The Long Tail of Steam Game Sales in 2026](https://gamedevreports.substack.com/p/gamediscoverco-the-long-tail-of-steam) (Dmitriy Byshonkov, GameDev Reports, 2026). About 5,000 games followed for a year or more: a shorter tail than in 2021, and a longer one for co-op.
- [83% of New Steam Releases Failed to Peak Above 10 Concurrent Players as 'Discoverability' Crisis Deepens](https://www.invenglobal.com/articles/29499/83-of-new-steam-releases-failed-to-peak-above-10-concurrent-players-as-discoverability-crisis-deepens) (Minwoo Kang, Inven Global, 2026). Reports Rhys Elliott of Alinea Analytics on both sides: money still goes to good games, while attention and Valve's review time suffer. Its count includes demos and DLC.
- [Steam on track to release 35,000 games this year — but who's playing?](https://protos.com/steam-on-track-to-release-35000-games-this-year-but-whos-playing/) (Protos Staff, 2026). SteamDB numbers for games above 500 reviews: 1,433 in 2024, 1,494 in 2025 and about 1,550 in 2026.
- ['Just deleted a couple terabytes of AI slop': Itch.io pushes back against the flood of AI on its storefront](https://pcgamer.com/software/ai/just-deleted-a-couple-terabytes-of-ai-slop-itch-io-pushes-back-against-the-flood-of-ai-on-its-storefront) (Andy Chalk, PC Gamer, 2026). The same wave on a smaller store: new pages per day doubled in two months, while downloads and purchases did not.
