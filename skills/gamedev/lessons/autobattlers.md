# Autobattlers

Also called: autobattler, auto battler, auto chess, autochess, async PvP, shared champion pool, bag size, gold interest, reroll, drafting, unit synergies, Teamfight Tactics, Super Auto Pets, Backpack Battles.

Every choice comes before the fight, and the fight has to tell you how you did. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/autobattlers/

## Symptoms

- I can't tell why I lost the fight
- every player builds the same team
- whoever wins the first rounds wins the match
- the shop phase feels rushed
- there is no reason to save money
- I never find the unit I need
- the same fight gives a different result on replay
- matches drag on too long
- new players are overwhelmed by traits
- nobody is online to play against

## Use it when

It fits players who like building a team and reading odds but not fast hands, and it can be played at a calm pace. A small team can start with stored opponents and no live netcode. When the fun you have in mind is giving orders during the battle, make a tactics or strategy game instead, because an autobattler takes exactly that away.

## Not when

Do not make an autobattler when players want to act during the battle. Do not start with live netcode for eight when stored boards can test the loop. Do not add more traits while testers cannot yet say why a fight ended as it did.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- pool size per unit: how hard upgrades are and how much rivals block each other
- shop size and reroll price: how much luck can be bought off
- interest step and cap: what saving is worth
- streak pay and loss damage: snowball and comeback
- upgrade rule and its stat multiplier: whether copies or new units win
- board size and unit range: how much placement matters
- fight speed, effects and recap: whether a loss teaches
- what you can see of rivals: whether scouting and pivoting happen
- shop timer: thinking or clicking speed
- number of units and traits: variety against learning load
- live or stored opponents: player count needed and interaction

## Shipping bar

What a shipped version does that a first working version leaves out: Fight animations are slowed until a nine against nine fight can be followed by eye.

Signs of the first-try version, to look for in a render or a run:
- attacks end before the eye finds them
- units stand so close that one hides another
- the win or loss screen is the only account of the fight

From [(TF)T-Minus Eighteen Weeks: The Story of TFT (Part 1)](https://teamfighttactics.leagueoflegends.com/en-au/news/dev/tf-t-minus-eighteen-weeks-the-story-of-tft-part-1/).

## Targets and checks

Replay the same boards and seed and compare the logs. Run thousands of bot matches and record win rate per unit and per trait, match length, and how often the leader after round 5 wins. After a lost fight, ask a new player what killed their team. Log gold held per round and rerolls per shop phase to see whether saving and spending both happen. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the fight first as a pure simulation: two boards and a seed in, an event log out, no input during it. Play the log back at a speed a person can follow, with readable health and hits and a recap of damage per unit. Then add the loop: a shop of 5 offers, reroll for 2 gold, sell, a small bench, front and back rows, 3 copies merge into an upgrade, income 5 per round plus interest. TFT pays 1 per 10 held up to 5; for matches of about 10 rounds start with 1 per 5 up to 3. Let shop odds and board size grow by round. Start with stored boards of the same round as opponents. Add a finite pool shared by the lobby only with live players or bots that draft (TFT 13.23: 22, 20, 17, 10, 9 copies by cost for 8 players). Run whole matches headless for balance.

- **Unity:** Unit and trait data in ScriptableObjects; the fight in plain C# with its own seeded generator such as Unity.Mathematics.Random, apart from MonoBehaviours, so it runs headless; views only read the event log.
- **Unreal:** Units in Data Assets or a Data Table; the fight in plain C++ with FRandomStream; actors replay the event log, and a commandlet or automation test runs matches without rendering.
- **Godot:** Units as custom Resources; the fight in a RefCounted script with its own seeded RandomNumberGenerator and no nodes; scenes animate the log, and --headless runs bot matches.

## Traps

A fight too fast or crowded to read, or large units hiding small ones. A shop phase that rewards clicking speed; an early build of TFT let quick hands juggle more units than the bench could hold, and Riot took that out. An early lead that decides the match. Every trait and item thrown at a new player under a running timer. Fight code that cannot be replayed from a seed, so no bug or balance complaint can be checked.

## Build it in this order

1. The fight as a function of two boards and a seed. Done when the same input gives the same log twice.
2. A replay slow enough to follow. Done when a tester can say which unit lost the fight.
3. Shop, bench and board, with three copies that merge, against boards you made by hand.
4. Gold, interest and health. Done when testers sometimes leave a unit they could afford.
5. Boards that other players left behind, from the same round. Let bots play whole matches and log who wins.
6. Live rivals and the shared pool last. Done when testers look at other boards before they buy.

## In VR

Put the board on a table in front of a seated player and let them grab units instead of pointing at tiny ones. Health and traits need a panel that can be pulled close, because small figures are unreadable at arm's length.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [/dev: Design Pillars of TFT](https://teamfighttactics.leagueoflegends.com/en-us/news/dev/dev-design-pillars-of-tft) (Riot Games, 2019). The team's own list of the skills the game should reward, from reading rivals to handling luck.
- [(TF)T-Minus Eighteen Weeks: The Story of TFT (Part 1)](https://teamfighttactics.leagueoflegends.com/en-au/news/dev/tf-t-minus-eighteen-weeks-the-story-of-tft-part-1/) (Riot Games). How a team of twelve prototyped the mode in eight weeks, and what had to be removed or slowed down.
- [(TF)T-Minus Ten Weeks: The Story of TFT (Part 2)](https://teamfighttactics.leagueoflegends.com/en-gb/news/dev/tf-t-minus-ten-weeks-the-story-of-tft-part-2/) (Riot Games). Why a cramped board and units hidden behind each other led to a turned board and hexes.
- [Teamfight Tactics patch 13.23 notes](https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-13-23-notes/) (Riot Games, 2023, Unit pool changes). Real pool sizes per cost, before and after, with the reason for the change.
- [How Teamfight Tactics was designed to target former League of Legends players](https://gamedeveloper.com/design/how-i-teamfight-tactics-i-was-designed-to-target-former-i-league-of-legends-i-players) (Game Developer, on David Abecassis's GDC Summer talk, 2020). How picking a player who wants no reflex test removed a high-skill clicking trick.
- [How to Play TFT, beginner's guide](https://mobalytics.gg/tft/guides/tft-beginners-guide) (Mobalytics, 2026). Current shop size, reroll price, upgrade rule and interest in one page.
- [The making of Hearthstone Battlegrounds](https://pcgamer.com/the-making-of-hearthstone-battlegrounds-we-wanted-a-mode-that-didnt-feel-as-pulverising) (PC Gamer, with Mike Donais and Conor Kou, 2019). How a shared pool lets a weaker team type work when nobody else is buying it.
- [In This Inventory Management Auto Battler You Fight With Your Backpack](https://80.lv/articles/in-this-inventory-management-auto-battler-you-fight-with-your-backpack) (80 Level, with PlayWithFurcifer, 2024). The stored-opponent form of the genre, with no timers.
- [Balatro and auto chess](https://gangles.ca/2024/07/07/balatro-auto-chess/) (Matthew Gallant, 2024). A designer's reading of why interest exists at all, and what contested stock does to builds.
- [Autochess: market status and design analysis](https://gamedeveloper.com/design/autochess-market-status-and-design-analysis) (Game Developer blog). Where the genre loses people: snowballing, luck and a heavy first hour.
