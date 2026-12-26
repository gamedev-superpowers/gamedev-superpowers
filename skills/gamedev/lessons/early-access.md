# Early access

Also called: early access, roadmap, update cadence, 1.0 launch, save compatibility, community feedback, live development.

Sell the game that exists today, and let the rest be a bonus. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/early-access/

## Symptoms

- we need money to finish the game
- players ask when a promised feature is coming
- an update broke everyone's saves
- no update has shipped in months
- reviews say there is nothing to do yet

## Use it when

When the game is already fun to play, gains from the time of many players (replayable, co-operative or built from systems), and you can keep updating it for as long as it takes. Not for a short story game, a game with nothing playable yet, or a finished game looking for a second launch.

## Not when

Do not promise dates or features on the store page or in updates that the person has not agreed to, and do not present early access as a pre-order. Do not plan the budget around early access sales, and do not enter early access only to find bugs in a finished game.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- first build: a smaller part that is finished, or everything half done
- price: now and at 1.0
- update rhythm: what the team can hold for years
- roadmap wording: a direction or a promise
- feedback: where it arrives and who answers
- saves: whether an update keeps progress
- length: how long until 1.0
- genre: a replayable game gives players a reason to come back after each update

## Shipping bar

What a shipped version does that a first working version leaves out: The early access release is treated as the only launch the game will get: what is in it is finished and good, and later parts are left out instead of all being half made.

Signs of the first-try version, to look for in a render or a run:
- Menus lead to content marked coming soon
- A roadmap with dates nobody can keep
- An update that deletes progress without warning
- No way to report a bug from the game

From ['Valheim': Vikings, Roadmaps & Buying a Horse During Early Access](https://www.youtube.com/watch?v=YoOCUpdYYm4).

## Targets and checks

Install the previous public build, play to a save, update to the new one and load it. Check that the build number shows in the game and in reports. Read the store text for dated promises. After release, report the days since the last build and update post. Compare each claim in the store text with the current public build: outside the plans, every one must be true today.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before helping to prepare early access, read the store's current rules on its own page and note the date. Run the build as a new player: is it playable and worth a session today? Make saves carry a version and load old ones, add a visible build number and a way to report a bug, and write update notes from the actual changes. Draft the store's answers about the current state and plans with no dates or features the person has not committed to. Release and price are the person's decision. Write the store text from the current build only, and keep plans in a separate block without dates. Offer a stable default branch and an opt-in test branch.

- **Unity:** Write Application.version (set in Player Settings) into every save and bug report, and load saves from the previous release before each update.
- **Unreal:** Keep a version field in your USaveGame class and migrate on load. Test with save files from the previous release.
- **Godot:** Store a version number in the save file you write with FileAccess under user://, and migrate older ones on load.

## Traps

Launching to pay the bills with a game that is not yet fun. Publishing a roadmap with dates. Breaking saves without warning. Going quiet: Steam shows a notice when a game has had no new build, or no update post, for more than 12 months. A store page that still describes the build from a year ago.

## In VR

Say which headsets and controls the early version supports and which comfort options are still missing.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Early Access (Steamworks documentation)](https://partner.steamgames.com/doc/store/earlyaccess) (Valve). Valve's rules and advice, and the questions every early access page has to answer.
- [Thriving in Steam Early Access: Turning 20XX's Slow Launch into Success](https://www.youtube.com/watch?v=jdc9-N48Cl4) (Chris King, 2019). A very quiet launch turned around with a fixed patch rhythm and careful wording about what comes next.
- ['Valheim': Vikings, Roadmaps & Buying a Horse During Early Access](https://www.youtube.com/watch?v=YoOCUpdYYm4) (Jonathan Smårs, 2024). Iron Gate on a launch far beyond plan, the trouble with a roadmap and which games should not use early access.
- [An empirical study of early access games on the Steam platform](https://sail.cs.queensu.ca/data/pdfs/EMSE2017_AnEmpiricalStudyOfEarlyAccessGamesOnTheSteamPlatform.pdf) (Dayi Lin, Cor-Paul Bezemer, Ahmed E. Hassan, 2018). Data on how often early access games update and how players review them.
- [Steam Playtest](https://partner.steamgames.com/doc/features/playtest) (Valve). A free way to get players into an unfinished build without selling it.
- [Release Process](https://partner.steamgames.com/doc/store/releasing) (Valve). The review and release steps that come before any launch.
- [User Reviews (Steamworks Documentation)](https://partner.steamgames.com/doc/store/reviews) (Valve). What happens to early access reviews after release: they stay and are marked, while recent reviews get the prominent places.
- [Offworld Trading Company Early Access Postmortem](https://www.designer-notes.com/offworld-trading-company-early-access-postmortem/) (Soren Johnson, Mohawk Games). What 14 months gave and took: problems found a year before release, a public test branch, and the price in reviews, press and tired people.
- [Making 20XX: Listening Well and Lucking Out](https://www.gamedeveloper.com/business/making-20xx-listening-well-and-lucking-out) (Chris King). A promise about rhythm instead of features: 71 updates in a row, one every two weeks, with a clock in the game that showed the next one.
- [A reflection on Early Access. Was it the right choice?](https://www.gamedeveloper.com/business/a-reflection-on-early-access-was-it-the-right-choice-) (Sterling Selover, 2019). The Forbidden Arts entered with less than 30% of its content, and players judged it as a finished product.
- [Postmortem: The journey of Inkbound through Early Access](https://www.gamedeveloper.com/production/postmortem-inkbound-s-journey-in-early-access) (Mark Cooke, Shiny Shoe, 2024). How feedback changed the structure of the game and removed its in-game shop.
- [Under Construction: The Process, Pressure, And Mindset Behind Developing With Early Access](https://gameinformer.com/2018/08/06/under-construction-the-process-pressure-and-mindset-behind-developing-with-early-access) (Derek Swinhart, Game Informer, 2018). The teams of Darkest Dungeon, Dead Cells and others on roadmaps, delays and why going silent is a mistake.
- [Introducing Early Access](https://store.steampowered.com/earlyaccessfaq/) (Valve). What the store tells the buyer: if you are not excited to play it as it is today, wait.

Shipped games:

- **Divinity: Original Sin 2**: Give the core story to a very small group, count unfinished placeholder lines, and measure every part of the game before release, because early access data only covers what early access contains. [The Making of Divinity: Original Sin 2](https://www.youtube.com/watch?v=uKwi_5nePZg)
