# Balancing with player data

Also called: telemetry, pick rate, win rate, ban rate, Wilson score interval, confounding, survivorship bias, A/B test, balance framework.

Numbers show where to look, not what to do. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/metrics-driven-balance/

## Symptoms

- everyone picks the same character or card
- some upgrades are never chosen
- forum says something is overpowered and nobody can tell
- a nerf made the win rate go up
- balance patches flip back and forth

## Use it when

A game with many interchangeable choices (cards, weapons, characters, upgrades) and enough games played to tell signal from noise. In a small playtest, watching five players teaches more than a chart. Single-player games can balance for fun; competitive games also need fairness across skill levels.

## Not when

Do not tune from a few dozen games, from raw win rate, or from one forum thread. Do not collect personal data you do not need, and tell players about telemetry as the platform rules require.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cost or availability of the option: changes pick rate
- numbers of the option: changes win rate
- when it can appear: changes which runs hold it
- counterplay available: changes win rate without touching it
- clarity of the description: changes pick rate
- audience: experts and new players need separate thresholds

## Shipping bar

What a shipped version does that a first working version leaves out: Thresholds are written per audience and tighten as ban rate rises; an option is only flagged when it crosses them, and the team then asks why before changing it.

Signs of the first-try version, to look for in a render or a run:
- sorting by raw win rate
- one global threshold for beginners and experts
- no sample size next to the percentage
- popularity treated as power

From [/dev: Champion Balance Framework](https://www.leagueoflegends.com/en-us/news/dev/dev-champion-balance-framework/).

## Targets and checks

The report shows n and a confidence bound for every row, splits by skill band, and a test feeds it known synthetic data (one truly stronger option, one only picked by strong players) and checks that the second is not flagged as overpowered without a warning.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Log every meaningful choice with its context: what was offered, what was taken, player skill band, point in the run, and the outcome. Report pick rate and win rate per option with the sample size and a Wilson lower bound, split by skill band. Before proposing a buff or nerf, state the likely confounders (who picks it, when it can be offered) and check one. Change one thing, say what the numbers should do, and compare the next period against it.

- **Unity:** Unity Analytics custom events for choices and outcomes, and Remote Config to change numbers without a new build; keep a local CSV log for playtests.
- **Unreal:** Send events through the analytics plugin interface or your own endpoint; keep numbers in DataTables so they can be exported and compared.
- **Godot:** Write one JSON line per decision to a file, or send it with HTTPRequest; keep numbers in Resources.

## Traps

Acting on a card with a few dozen games. Comparing a card usually taken late in a run with one taken early, since a run that lasted long enough to be offered it was already doing well. Pooling new and expert players, who pick and win differently. Nerfing whatever is most popular: popular can mean fun. Shipping a change with no way to see what it did next week.

## In VR

Also log physical choices: which hand, how often a weapon is holstered, how long a reload takes. A weapon can lose because it is tiring, not weak.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder) (Game Developer, 2018). What was logged, the two numbers that mattered most and a card that data and feel changed twice.
- ['Slay the Spire': Metrics Driven Design and Balance](https://www.gdcvault.com/play/1025731/) (Anthony Giovannetti (Mega Crit Games), 2019). The full talk on metrics from early on and through early access.
- [/dev: Champion Balance Framework](https://www.leagueoflegends.com/en-us/news/dev/dev-champion-balance-framework/) (Riot Games, 2019). Public thresholds for four audiences, using win, ban and pick rate differently in each.
- [How Not To Sort By Average Rating](https://www.evanmiller.org/how-not-to-sort-by-average-rating.html) (Evan Miller). Why a raw percentage misleads on small samples, and the Wilson lower bound with code.
- [Evaluating Competitive Game Balance with Restricted Play](https://homes.cs.washington.edu/~zoran/jaffe2012ecg.pdf) (Alexander Jaffe, Alex Miller, Erik Andersen, Yun-En Liu, Anna Karlin, Zoran Popović, 2012). Measure balance before there are players, by pitting a restricted agent against a normal one.
- ["Embarrassingly Causal": Causal Use of Associational Data in Magic The Gathering Drafts](https://arxiv.org/pdf/2604.18314) (Mark Louie F. Ramos, 2026). How public card win rates are confounded and selected, and what it takes to read them as cause.

Shipped games:

- **Clash Royale**: Let levels scale only damage and hit points so interactions hold, give every card a moment and a counter, change old cards by small stat steps about monthly, and judge them by use rate, win rate and your own play. [Balancing Cards in Clash Royale](https://www.youtube.com/watch?v=bHLQQh8Ctu4)
- **Opus Magnum**: Give a small toolset, an open task and unlimited room, so any working machine passes, then offer cost, cycles and area to players who want to improve. [Open-Ended Puzzle Design at Zachtronics](https://www.youtube.com/watch?v=U4uH1ynH3Rs)
- **Slay the Spire**: Aim for every card to have a place, not equal strength; send data from every finished run to your own server, question what inflates it, and ship changes often enough to see their effect. [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0)
