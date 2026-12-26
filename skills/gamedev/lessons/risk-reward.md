# Risk and reward

Also called: push your luck, loss aversion, prospect theory, gamble, high risk high reward, risk vs reward, stakes, risky choices, greed mechanic, double or nothing, risk reward tradeoff.

The bigger the gamble, the better it should pay. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/risk-reward/

## Symptoms

- players always pick the safe option
- the optional challenge room is never entered
- one strategy dominates every run
- players quit after one big loss
- players feel cheated by near misses

## Use it when

Combat (aggressive play for bonuses), roguelike room choices, wagering mechanics, extraction shooters, optional challenges, and any decision where safety competes with reward.

## Not when

Don't add push-your-luck or near-miss effects to games for children or games with real-money purchases, and never fake near misses. In a linear game with no meaningful choice, a risk option is padding. If players already pick the risky option more than 75% of the time, it pays too much; don't raise it further just because the design says 2x.

## Targets and checks

Simulate both options for 100,000 runs each and assert the expected value of the risky option is 1.5x to 2x the safe one. In playtests log how often each option is chosen; both should land between roughly 25% and 75%. If the risky option is under 25%, raise its payoff; if over 75%, lower it. Add a unit test that the displayed odds match the sampled frequencies within 1 percentage point, and that near-miss events are counted from real outcomes only. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the risky option's expected value at least ~1.5-2× the safe option's to overcome loss aversion, show the stake and the payoff explicitly before commitment, let players bank partial progress (checkpoints, cash-out), compute near misses from real outcomes only (never inflate their frequency), and log how often each option is chosen to check both are viable.

- **Unity:** Expose reward and risk values on ScriptableObjects so designers can tune them; log choices and outcomes with Analytics custom events.
- **Unreal:** Reward tables in DataTables or CurveTables; log choices with the Analytics plugin and review in Insights or an external dashboard.
- **Godot:** Exported Resource fields for stakes and payoffs; log choices and outcomes to a CSV in user:// for balance review.

## Traps

Risky options that pay only slightly more, so nobody takes them. Losses that wipe out hours of progress with no banking. Hidden odds. Engineered near misses (displaying a near-win that the roll did not produce). Rewards so big for risk that safe play is pointless.

## In VR

Physical risk feels stronger in VR (heights, enemies at arm's length), so perceived danger is higher than the numbers suggest; keep real comfort risks (sudden falls, forced motion) out of the gamble.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Prospect Theory: An Analysis of Decision under Risk](https://doi.org/10.2307/1914185) (Daniel Kahneman, Amos Tversky, 1979). Losses loom larger than equal gains, and people treat sure things and small probabilities in predictably odd ways.
- [Gambling near-misses enhance motivation to gamble and recruit win-related brain circuitry](https://doi.org/10.1016/j.neuron.2008.12.031) (Luke Clark, Andrew J. Lawrence, Frances Astley-Jones, Nicola Gray, 2009). Near-misses felt worse than full misses yet increased the wish to play, and activated win-related striatum and insula.
- [The Neural Basis of Loss Aversion in Decision-Making Under Risk](https://doi.org/10.1126/science.1134239) (Sabrina M. Tom, Craig R. Fox, Christopher Trepel, Russell A. Poldrack, 2007). fMRI of 50/50 gambles: the same reward areas ramp up with potential gains and down, more steeply, with potential losses.
- [The psychology of the near miss](https://doi.org/10.1007/BF01019932) (R. L. Reid, 1986). Early account of why near misses sustain play, and how machines were designed to produce them.
- [The Loss of Loss Aversion: Will It Loom Larger Than Its Gain?](https://doi.org/10.1002/jcpy.1047) (David Gal, Derek D. Rucker, 2018). A critical review arguing loss aversion is less general than usually claimed.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Ch. 13 Game Mechanics Must Be in Balance). Balance types such as meaningful choices, skill vs. chance, and reward vs. punishment.

Shipped games:

- **Dome Keeper**: Waves of monsters put a clock on the mining, so which way to dig and how much to carry become real choices. What you bring back buys upgrades for digging or for fighting, and each phase gives the other its reason. [Dome Keeper — game overview](https://godotengine.org/showcase/dome-keeper/)
- **DOOM (2016)**: Dropping regenerating health and cover, and making health and ammo come from enemies, pushes players toward danger instead of away from it. [Embracing Push Forward Combat in 'DOOM'](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in)
