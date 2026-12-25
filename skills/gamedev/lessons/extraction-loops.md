# Extraction loops

Also called: extraction shooter, extraction game, gear fear, raid, stash, loadout, free kit, secure container, safe pocket, exfil, PvPvE, Escape from Tarkov, Hunt: Showdown, ARC Raiders.

What you pick up is yours only after you walk out with it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/extraction-loops/

## Symptoms

- players only bring the cheapest gear
- nobody uses the good items
- new players lose everything and quit
- people camp the exit
- there is no tension when I have nothing to lose
- sorting the stash is a chore
- rich players just stomp everyone
- money piles up and means nothing
- I lost my gear to a disconnect
- items are being duplicated

## Use it when

Use it when you want a match where caution, greed and leaving early are all real choices, and you have something for players to keep between matches. It needs a reason to care about items. For a single fight with a fresh start every time, a battle royale or an arena is simpler. Where losing an hour of progress would only annoy, keep the loot and make the run a roguelite.

## Not when

Do not use extraction where losing carried items would undo hours of unrelated progress, or in a story game that players expect to keep moving. Do not add other players before loot, loss and exit work against AI. Do not store a multiplayer stash on the client.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- what death takes: how careful players are
- secure slots: what is safe to chase
- free kits and insurance: whether anyone can come back
- exit count, delay and noise: how the ending plays
- raid timer: when caution stops paying
- loot value and where it lies: who goes into danger
- selling prices and sinks: whether money still matters
- resets and long goals: whether people hoard
- matchmaking by gear value: how unfair a meeting is
- AI threat against player threat: what kind of fear
- server ownership of items: cheating and duplication

## Shipping bar

What a shipped version does that a first working version leaves out: A player who has lost everything can still start a raid with a free loadout.

Signs of the first-try version, to look for in a render or a run:
- good items never leave the stash
- one death can end a player's ability to play
- the single exit is always watched
- sorting items takes longer than a raid

From [Yager sunsetting The Cycle: Frontier after cheaters cause irreparable damage](https://gamedeveloper.com/business/yager-sunsetting-the-cycle-frontier-after-cheaters-cause-irreparable-damage).

## Targets and checks

Watch how much players carry in compared with what they own, and whether that falls over time. Measure survival rate for first raids, raids until a first successful exit, the share who stop playing after a death, and deaths within sight of an exit. Cut the connection during an exit and during death and check no item is lost or doubled. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model three places for items: stash (kept), carried (lost on death) and a small secure pocket (kept). Let the server own all three and commit them once per raid, so a disconnect or crash cannot copy or erase items. Build the raid with a timer, loot spots of different value and danger, and at least two exits that take a few seconds to use and announce the attempt. Always offer a free random kit that cannot be sold or stored. For every kit compute survival times bag minus the chance of death times its cost, and keep good kits clearly above the free one. Between raids add selling, repairs or crafting and goals that a failed run can still advance. Test against AI enemies before other players. Log value carried in, value carried out, survival rate by experience, where deaths happen and the share of free kits.

- **Unity:** Item data in ScriptableObjects with stable ids; the inventory lives on a server or backend and is written in one transaction at raid end, never only in PlayerPrefs.
- **Unreal:** Item definitions as Data Assets, inventory components replicated to their owner only, and persistence on your own backend instead of a local SaveGame.
- **Godot:** Item Resources identified by id; a headless server owns the inventories and saves them, and clients only request moves.

## Traps

A stash that takes longer to manage than a raid takes to play. An exit that others can watch from safety with no second choice. Good items so rare that nobody dares carry them. Rich players who meet new ones with no limit on either side. No way back after losing everything. Trusting the client with inventories, which lets cheaters copy items.

## Build it in this order

1. One map, one exit, loot and AI enemies. Done when testers argue about one more room.
2. The stash, and loss on death, owned by the server. Done when a cut connection neither loses nor copies an item.
3. The free kit. Done when a tester who has nothing is back in a raid within a minute.
4. A second exit, and a sound when somebody uses one. Done when deaths no longer cluster at one door.
5. Selling, insurance and goals. Work out the average per raid for each kit, then compare it with the log.
6. Other players last.

## In VR

Packing and checking a real bag is good tension, so make stowing quick to learn and hard to do by accident. A dropped item must be easy to find again, and death should not throw or spin the camera.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- ["We never planned the game to be for everyone": How Escape from Tarkov pioneered a new era of FPS](https://www.gamesradar.com/games/fps/we-never-planned-the-game-to-be-for-everyone-escape-from-tarkovs-creator-reflects-on-the-unwavering-vision-that-pioneered-an-fps-genre) (GamesRadar+, with Nikita Buyanov). Where the idea of extraction came from, told by the maker of the game that named it.
- [Arc Raiders dev dives deep on plans for bigger updates, changing Expeditions and more](https://www.gamesradar.com/games/third-person-shooter/its-emboldened-us-to-keep-going-arc-raiders-devs-dive-deep-on-plans-for-bigger-updates-changing-expeditions-and-learning-from-the-best-and-worst-in-players) (GamesRadar+, with Embark Studios, 2026). How a long-term goal made some players afraid to use their gear, and why other players stay in the game.
- [Arc Raiders lead admits putting together new loadouts is a pain](https://www.pcgamer.com/games/action/arc-raiders-lead-admits-putting-together-new-loadouts-is-a-pain-when-you-want-to-just-get-in-there-and-do-stuff-says-the-game-got-a-lot-right-but-looking-through-a-bunch-of-menus-isnt-necessarily-it) (PC Gamer, quoting Virgil Watkins). The cost of the menus between raids.
- [Yager sunsetting The Cycle: Frontier after cheaters cause irreparable damage](https://gamedeveloper.com/business/yager-sunsetting-the-cycle-frontier-after-cheaters-cause-irreparable-damage) (Game Developer, 2023). What cheating did to one extraction game, and what was added to make it easier to join.
- [40% of Hunt: Showdown players have never killed another player](https://www.pcgamer.com/40-of-hunt-showdown-players-have-never-killed-another-player-says-hunt-showdowns-general-manager) (PC Gamer, quoting David Fifield). A measured sign of how far many players get in a PvP extraction game.
- ['We all thought we were bringing extraction to the masses, and we didn't'](https://www.pcgamer.com/games/we-all-thought-we-were-bringing-extraction-to-the-masses-and-we-didnt/) (PC Gamer, quoting Bungie, 2026). A large studio on why a faithful extraction shooter was too hard for many.
