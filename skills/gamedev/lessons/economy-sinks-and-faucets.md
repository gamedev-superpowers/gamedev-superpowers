# Economy sinks and faucets

Also called: game economy, virtual economy, inflation, currency sink, money sink, faucet and drain, resource sinks, gold inflation, economy balance, currency flow, hyperinflation in games.

Money flows in, money must flow out, or prices explode. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/economy-sinks-and-faucets/

## Symptoms

- late-game players have millions of gold and nothing to spend it on
- player market prices keep rising patch after patch
- new players cannot afford anything in trading hubs
- rewards stop motivating because the currency is worthless
- players hoard consumables instead of using them

## Use it when

Any game with currencies, crafting materials, trading, shops or upgrade costs: RPGs, MMOs, survival, base builders, live-service and free-to-play games. Even a single-player game benefits from a source/sink map to avoid late-game currency that has nothing to buy.

## Not when

Don't build a full faucet and sink model with telemetry and live tuning for a short single-player game with one currency and fixed prices. A table of total earnable currency against total purchasable cost is enough. In a game with no trading, a growing stockpile usually means there is nothing to buy, so add things worth buying rather than punishing sinks like repair fees or taxes. Skip the inflation maths unless players trade with each other or the game runs for months.

## Targets and checks

Route every gain and loss of currency through one function and log source, amount and running balance. Simulate 1, 5 and 20 hours of play with a script or bot and plot the balance: the median should stay within one to three upgrade costs of the next purchase and should not climb forever. Add a conservation check: total earned minus total spent must equal the balance. In a multiplayer game, report money supply per active player per day and the share held by the top 1% of players.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model the economy as a graph of resources with faucets, sinks, converters and stocks. For each faucet and sink, estimate the expected rate per player-hour at each stage of progression and log the real rates in telemetry (gold in, gold out, by source and sink). Target a small positive net that matches the cost curve of the next upgrade. Prefer sinks that players choose (upgrades, cosmetics, convenience) over punishing ones. Review the money supply per active player weekly in live games, and add sinks before raising faucets.

- **Unity:** Keep currencies, prices and drop rates in ScriptableObjects or remote config; log faucet/sink events through your analytics service with the source as a parameter.
- **Unreal:** Store prices and rewards in Data Tables/Curve Tables; track currency as a GAS attribute or a save-game struct; send telemetry events through the Analytics plugin.
- **Godot:** Economy numbers in Resources or JSON; an autoload Economy node that is the only place currency changes, so every faucet and sink can be logged in one spot.

## Traps

Adding new faucets (events, rewards) without matching sinks. Sinks that only bite new players, while rich veterans are untouched. Fixed sinks that become trivial as income scales (a 100-gold repair when players earn 10,000 per hour). Trading that lets bots convert time into currency and flood the market. Balancing with averages only, ignoring the top 1% who hold most of the money. Removing currency abruptly, which players experience as theft.

## In VR

VR sessions are often shorter and more physical than flatscreen ones, on Quest/standalone, PC VR and PSVR2 alike, so tune faucets per session rather than per long grind, and avoid sinks that require lots of menu shopping in a headset; diegetic sinks (repairing a weapon at a bench, paying a hand-held toll) fit better.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Value chains: A method for creating and balancing faucet-and-drain game economies](https://lostgarden.com/2021/12/12/value-chains/) (Daniel Cook, 2021). A practical method to map resources from source to drain and tie each to a player need.
- [Virtual Worlds: A First-Hand Account of Market and Society on the Cyberian Frontier](https://doi.org/10.2139/ssrn.294828) (Edward Castronova, 2001). Early economic study of EverQuest showing virtual economies follow real economic behavior. Crossref lists 2002 for the SSRN record.
- [Virtual Economies: Design and Analysis](https://doi.org/10.7551/mitpress/9525.001.0001) (Vili Lehdonvirta, Edward Castronova, 2014). Textbook on designing virtual economies: money supply, sinks, inflation and market design.
- [Simulating Mechanics to Study Emergence in Games](https://doi.org/10.1609/aiide.v7i3.12477) (Joris Dormans, 2011). Machinations diagrams: sources, drains, pools and converters, simulated before the game is built.
- [Machinations documentation](https://docs.machinations.io/) (Machinations, 2024). Tool for modeling and simulating faucet, pool and drain economies visually.
- [Game Balance](https://www.routledge.com/Game-Balance/Schreiber-Romero/p/book/9781498799577) (Ian Schreiber, Brenda Romero, 2021, Chapter 6, Economic Systems, and Chapter 7, Trading Systems). How resources move through a game, and what changes once players can trade.

Shipped games:

- **Path of Exile**: Start the economy over on a fixed 13-week calendar, ship content large enough to market, and get variety by stacking random axes and reusing what exists. [Designing Path of Exile to Be Played Forever](https://www.youtube.com/watch?v=tmuy9fyNUjY)
- **Ultima Online**: Tag objects with resources and let creatures want them; but creature searches, pathfinding and every closed supply of resources have to survive real player counts and hoarding. [Classic Game Postmortem: Ultima Online](https://www.youtube.com/watch?v=lnnsDi7Sxq0)
