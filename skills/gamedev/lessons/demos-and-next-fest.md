# Demos and Next Fest

Also called: steam demo, next fest, median playtime, demo length, demo store page, vertical slice, festival, wishlist button.

Test the demo on strangers before you spend your one festival on it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/demos-and-next-fest/

## Symptoms

- when should I release my demo
- how long should my demo be
- we got almost no wishlists from Next Fest
- people quit the demo after a few minutes
- should the demo stay up after the festival

## Use it when

When the fun of your game is hard to explain and easy to feel, and a part of it is already polished. Valve’s own page generally suggests a demo at launch and names this case as an exception. Wait if the first ten minutes are still changing every week, and use a private playtest until then.

## Not when

Do not ship hidden full-game content inside the demo package. Do not quote a festival survey’s median as an expected result: respondents chose to answer. Do not use the festival as the first test on strangers. Do not register, release, notify players or take the demo down for the person.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- first minutes: how many people stay to see the idea
- end point: content, time or a replayable loop
- release date of the demo: time to fix it before the crowd
- wishlists before the festival: the strongest link to the result in the February 2026 survey
- which festival: a small one for your genre or the big one
- creators: whether channels have played it before the fest
- wishlist button: whether a happy player acts at once
- how long it stays up: late players and late videos

## Shipping bar

What a shipped version does that a first working version leaves out: The demo tells players on its home screen where to leave feedback and, if it will be taken down, when.

Signs of the first-try version, to look for in a render or a run:
- No way to send feedback from the menu
- The demo disappears after the festival without notice
- The store page does not show the demo clearly

From [Steam Next Fest Tips (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/tips).

## Targets and checks

Install the demo on a clean account and play to the end without help. Open every wishlist button and check that it lands on the full game’s page. Search the package for full-game maps and assets. Confirm that the base store page shows the demo button after republishing. Report median playtime, and the share of players reaching each checkpoint, before and after each fix.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Help build a public demo and plan its release. Read the store’s demo page and the festival’s page for the exact edition, confirm that the edition is still on, and note the date read. Make the demo a separate build target from the same project, with full-game content left out of the package. Limit it by content, and use a timer only if the person asks for one. Add a wishlist button in the main menu, pause menu and end screen, a feedback link, and a visible version. Record session length and the last checkpoint reached, with consent where the law requires it. Work back from the festival’s review deadline to a calendar with time for one failed review. The person registers, submits, releases and sends the notification.

- **Unity:** Use a separate build profile with a DEMO scripting define, list only the demo scenes, and check the build report for assets from the full game.
- **Unreal:** Make a second build target or packaging profile with its own Steam App ID, list the maps to cook, and confirm that no full-game maps are in the pak files.
- **Godot:** Add an export preset with a custom feature such as demo, exclude full-game resources in its filters, and branch with OS.has_feature("demo").

## Traps

Putting the demo out for the first time on the morning of the festival. Ending on a timer in the middle of the fun. A demo that shows everything, so nobody needs the game. Forgetting to republish the main store page, so the demo button never appears. Taking the demo down the day after, while people still have it in their library. Entering the festival a year before release because it is there: you get one.

## In VR

Put comfort settings before the first movement and keep the demo playable seated where the game allows it. Say on the page which headsets it was tested on. To stream a VR demo to Steam, Valve says to use an external tool such as OBS.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Demos (Steamworks documentation)](https://partner.steamgames.com/doc/store/application/demos) (Valve). How a demo is set up, its optional store page, the single notification and Valve’s advice on timing and length.
- [Steam Next Fest (Steamworks documentation)](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest) (Valve). Who may enter, the deadlines before the event, and how games are shown at random at first and by taste later.
- [Steam Next Fest Tips (Steamworks Documentation)](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/tips) (Valve). Small things that are easy to forget, such as a feedback link and a notice before the demo goes away.
- [An update on February 2027 Next Fest](https://store.steampowered.com/news/group/4145017/view/696530069632320391) (Valve, 2026). The cancellation, its three reasons and what registered developers should do.
- [Benchmarks: How Many Wishlists Can I get From Steam Next Fest](https://howtomarketagame.com/2025/03/26/benchmarks-how-many-wishlists-can-i-get-from-steam-next-fest/) (Chris Zukowski, How To Market A Game). Results of the February 2026 fest by wishlists before it, from 182 survey answers.
- [Making sense of the February 2026 Steam Next Fest](https://howtomarketagame.com/2026/04/13/making-sense-of-the-february-2026-steam-next-fest/) (Chris Zukowski, How To Market A Game, 2026). Compares four editions, and finds that demos out for more than a month did better in the survey.
- [GameDiscoverCo: October 2026 Steam Next Fest Results](https://gamedevreports.substack.com/p/gamediscoverco-results-of-the-october) (Dmitriy Byshonkov, GameDev Reports, 2026). Estimates across the whole edition of 7,319 demos, including games a survey never hears from.
- [What is a good median play time for a demo? [Benchmark]](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/) (Chris Zukowski, How To Market A Game, 2022). Playtimes of 130 demos, and one that went from 15 to 42 minutes after balance changes and an easier default.
- [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh) (LocalThunk, 2025). Why a demo limited to 50 rounds was replaced by one limited in content.
- [Steam Next Fest disappoints Japanese indie devs with meager Wishlist gains](https://automaton-media.com/en/news/steam-next-fest-disappoints-japanese-indie-devs-with-meager-wishlist-gains-but-theres-an-important-catch-to-how-the-algorithm-works/) (Amber V, Automaton West, 2025). Developers who got little from the June 2025 edition say so, one with a gain in the double digits.
- [Wishlist-to-buyer conversions for games with Steam Next Fest demos](https://alineaanalytics.substack.com/p/wishlist-to-buyer-conversions-for) (Rhys Elliott, Alinea Analytics, 2026). Estimates for four games from October 2025, one with a much-played demo and weak sales. The author’s company sells this data.
- [Third-Party Events on Steam](https://steamcommunity.com/groups/steamworks/announcements/detail/689776572217952830) (Valve, 2026). Why demo events by others could not take the place of the February 2027 edition.
  - Verified fact: Valve did not accept the submissions for demo events around February 2027, because they would meet the same backlog of build reviews. It also reported substantial progress in review timing.

Shipped games:

- **Balatro**: Dress a new system in a theme people already know, put a hobby project down when the drive goes, and limit a demo by its content instead of its rounds. [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh)
