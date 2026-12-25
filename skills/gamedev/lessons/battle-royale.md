# Battle royale

Also called: battle royale, BR, shrinking circle, safe zone, blue zone, storm, the ring, drop, hot drop, loot tiers, last player standing, PUBG, Fortnite, Apex Legends.

One life, a map that shrinks and long quiet that makes every gunshot matter. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/battle-royale/

## Symptoms

- matches drag and nothing happens
- the last players hide in a bush until the end
- everyone lands in the same spot
- I die in the first minute and quit
- the circle decides who wins
- the late game is pure chaos
- the lobby never fills
- I can't find a gun before I get shot
- players camp outside the zone and heal
- the server lags with many players

## Use it when

It needs enough players to fill a match, a map that holds them and patience for quiet. With a small team or a small audience, shrink everything: twenty players, a small map, bots and a ten minute match. When the fun you want is constant shooting, make an arena mode with respawns instead.

## Not when

Do not start a battle royale without a way to fill matches, whether an audience or bots. Do not build the big map before the zone and the drop are fun on a small one. Do not let the server trust positions or damage from clients.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- players per square kilometer: how soon fights start
- phase wait and shrink times: pace and match length
- zone damage curve: whether healing outside works
- where circles may end: luck against planning
- drop path and descent: how players spread
- loot density and tiers: risk of each landing spot
- time to kill: whether a surprised player can answer
- sound and visibility: whether players can read danger
- squad size and ways back: cost of an early death
- bots and matchmaking: full lobbies and first matches
- vehicles and movement: how much distance hurts

## Shipping bar

What a shipped version does that a first working version leaves out: Zone timings are tuned per mode from match data: how many survive each phase, how dense the players are and how much zone damage they take.

Signs of the first-try version, to look for in a render or a run:
- every phase has the same length
- circles end in the same place each match
- players sprint into late circles all at once
- standing outside and healing wins

From [[Dev Letter] Blue Zone Revamp](https://pubg.com/en/news/10280).

## Targets and checks

Plot deaths over time and on the map, landing spots, players alive at the start of each phase and how many die to the zone. Time the first encounter and the longest stretch without one. Watch first matches of new players. Load test with bots at full player count while measuring server tick time and bandwidth per client. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the zone first and drive it from data: per phase a wait, a shrink time, a radius and damage per second, with the next circle drawn on the map before it moves and kept inside the current one. Then the drop (a flight line that spreads players and a steerable descent), then loot points in tiers with named high-value areas, then one-life elimination with spectating. Keep the server authoritative and send each client only nearby entities. Fill empty places with bots from the start so one developer can play a full match. Begin with 24 players, a first circle of 500 m radius and five phases that total about 16 minutes, and check that the wall never moves faster than a player runs. Log time of each death, landing spots, players alive per phase and damage taken from the zone.

- **Unity:** For large counts, Netcode for Entities with GhostRelevancy so clients receive only nearby ghosts; zone phases in a ScriptableObject; a dedicated server build.
- **Unreal:** World Partition for the map, the Replication Graph to cut what each connection is sent, a dedicated server target and Data Assets for zone phases.
- **Godot:** A headless dedicated server export, MultiplayerSynchronizer visibility filters for distance, and custom Resources for the zone phases.

## Traps

Waits so long that nothing happens for minutes, or late shrinks so fast that everyone arrives at once. Circles that end in the same place or somewhere with no cover. One drop spot so good that everyone lands there, or so poor that nobody does. Loot that takes longer to read than to fight over. A first fight with bare hands that ends the session before it starts. Netcode that sends every player everything.

## Build it in this order

1. The zone alone on a small map, with dots for players, played at ten times the speed. Done when a running dot always gets in.
2. One gun, one life and bots, on a server that owns positions and damage. Done when a match ends by itself.
3. The drop. Done when testers land in different places.
4. Loot in tiers. Done when some testers choose the poor farm on purpose.
5. The full player count with bots. Measure server time per tick and data per client.
6. Squads, a way back after death, and only then a bigger map.

## In VR

Long marches and vehicles cause motion sickness, so keep the map small and offer teleport or slower movement. Show the next circle on a wrist or held map that a player can read without stopping.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [[Dev Letter] Blue Zone Revamp](https://pubg.com/en/news/10280) (PUBG: BATTLEGROUNDS Team, 2026). A team explaining what its zone is for, what went wrong with its timings and what it will measure.
- [Patch Notes - Update 42.1](https://pubg.com/en/news/10179) (PUBG: BATTLEGROUNDS Team, 2026). The match lengths and zone changes that went into the game.
- [PLAYERUNKNOWN: From Mod Creator to Creative Director of PUBG](https://www.youtube.com/watch?v=TJQR1Sfinjk) (Brendan Greene, 2018, Minutes 4 to 15 and 50). From a mod on a rented server to the game, including why the zone is a circle.
- [The creator of PUBG on where battle royale started and where it's going](https://www.vice.com/en/article/the-creator-of-pubg-on-where-battle-royale-started-and-where-its-going) (Vice, with Brendan Greene, 2020). Pacing, fairness and why the plane replaced a shared starting pile.
- [Designing the giant battle royale maps of PlayerUnknown's Battlegrounds](https://gamedeveloper.com/design/designing-the-giant-battle-royale-maps-of-i-playerunknown-s-battlegrounds-i-) (Game Developer, with Brendan Greene, 2017). The landing choice, building density and sound as parts of the map.
- [Why Respawn made battle royale shooter Apex Legends](https://gamesbeat.com/mackey-mccandlish-interview-why-respawn-made-battle-royale-shooter-apex-legends/2) (GamesBeat, with Mackey McCandlish, 2019). The playtest cost of the genre and how named loot zones help a new player choose.
- [Matchmaking, Bots, Controls, and The Combine Update](https://www.fortnite.com/news/matchmaking-bots-controls-and-the-combine-update) (Epic Games, 2019). How Fortnite introduced bots and what happens when one defeats you.
