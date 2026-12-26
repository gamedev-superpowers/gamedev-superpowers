# Flow and difficulty curves

Also called: flow state, difficulty curve, DDA, dynamic difficulty adjustment, difficulty spike, Csikszentmihalyi, sawtooth difficulty, difficulty ramp, too hard, pacing, AI director, flow channel.

Hard enough to need you, easy enough to win. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/flow-and-difficulty/

## Symptoms

- new players quit in the first level
- experienced players are bored for hours
- difficulty spikes at one boss
- players notice the game going easy on them
- players die on purpose to get an easier fight

## Use it when

Any game with a skill curve: action, platformers, shooters, racing (rubber-banding). Use DDA for broad audiences and long campaigns; prefer fixed, published difficulty in competitive and mastery-focused games where fairness matters more than comfort.

## Not when

Don't add dynamic difficulty to a game with leaderboards, speedruns, ranked or competitive play, or when you have no telemetry to tune it with; a hidden adjustment there is a fairness bug. For a game with a handful of hand-built levels, a tuned sawtooth curve plus explicit difficulty modes and generous checkpoints is usually enough. Never adjust in the middle of a fight.

## Targets and checks

Log every adjustment (time, knob, old value, new value) and assert that no knob ever leaves the designed value by more than 15%. Simulate bots at skill 0.3, 0.6 and 0.9 over 100 runs: deaths per encounter should move toward the target (for example 1-3 per boss) and the gap between weak and strong bots should shrink with DDA on. In playtests log deaths per checkpoint and flag any above 3x the median, and plot challenge over time to confirm a recovery stretch of about 20 s after each peak. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Shape each level as a sawtooth curve (ramp for 60-120 s, peak, ~20 s recovery), keep a rolling skill estimate from the last 5-10 encounters (deaths, damage taken per minute, retries), let DDA move only a few hidden knobs (health-pickup rate, enemy accuracy, spawn delay) by at most ±15% from the designed value at checkpoints rather than mid-fight, log every adjustment, and always ship explicit difficulty modes alongside it.

- **Unity:** Keep curves in AnimationCurve fields on a ScriptableObject; log encounters with Unity Gameplay Services Analytics custom events to see where players die.
- **Unreal:** Store difficulty curves as Curve Float/CurveTable assets and knobs as GameplayAbility attributes; log with the Analytics plugin or Insights trace events.
- **Godot:** Curve resources for the designed ramp, an autoload DifficultyDirector holding the skill estimate, and a CSV/JSON log written to user:// for playtests.

## Traps

Adjusting mid-fight so players see enemies suddenly miss. Large swings that let skilled players exploit the system by playing badly on purpose. A flat curve with no recovery after peaks. Tuning only with the dev team, who are far more skilled than new players. DDA in a game whose community compares scores or times.

## In VR

Physical effort and fatigue join the difficulty curve: arm stamina, standing time and motion comfort limit how long a peak can last, so recovery stretches need to be longer and actually restful.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Flow in games (and everything else)](https://doi.org/10.1145/1232743.1232769) (Jenova Chen, 2007). Short, readable take on the flow channel and on letting players choose their own difficulty through play (flOw).
- [The case for dynamic difficulty adjustment in games](https://doi.org/10.1145/1178477.1178573) (Robin Hunicke, 2005). The Hamlet system: watching player state (health, misses) and quietly adjusting supply and enemies, plus the design risks of doing it visibly.
- [GameFlow](https://doi.org/10.1145/1077246.1077253) (Penelope Sweetser, Peta Wyeth, 2005). Turns Csikszentmihalyi's flow conditions into a checklist of game criteria: challenge, skill, control, clear goals, feedback.
- [The Designer's Notebook: Difficulty Modes and Dynamic Difficulty Adjustment](https://www.gamedeveloper.com/design/the-designer-s-notebook-difficulty-modes-and-dynamic-difficulty-adjustment) (Ernest Adams, 2008). A designer's view of difficulty modes versus automatic adjustment, and when DDA feels like cheating.
- [Neural correlates of experimentally induced flow experiences](https://doi.org/10.1016/j.neuroimage.2013.08.019) (Martin Ulrich, Johannes Keller, Klaus Hoenig, Christiane Waller, Georg Grön, 2014). fMRI study comparing flow with boredom and overload; difficulty was adjusted continuously to each subject's skill.
- [Integrating Narrative and Design: A Portal Post-Mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf) (Kim Swift, Erik Wolpaw, 2008). Portal's makers on weekly playtesting, teaching one portal idea per test chamber, and fitting the story around the puzzles.
- [Best Of GDC: The Secrets Of Portal's Huge Success](https://www.gamedeveloper.com/game-platforms/best-of-gdc-the-secrets-of-i-portal-i-s-huge-success) (Mathew Kumar, 2008). A write-up of the Portal GDC 2008 postmortem, useful if you want the main points without the slides.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Ch. 16 Experiences Can Be Judged by Their Interest Curves). Sketching tension over a session to spot flat stretches and missing peaks.
- [Game AI Pro: Collected Wisdom of Game AI Professionals](http://www.gameaipro.com/) (Steve Rabin (ed.), 2013, Ch. 42 A Rubber-Banding System for Gameplay and Race Management). Adjusting opponents to keep races close without the player noticing.

Shipped games:

- **DOOM (2016)**: Dropping regenerating health and cover, and making health and ammo come from enemies, pushes players toward danger instead of away from it. [Embracing Push Forward Combat in 'DOOM'](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in)
- **Left 4 Dead**: Valve used the highest of four survivor intensity estimates to pace encounters. The director maintained full pressure for 3 to 5 seconds after a peak, then let the fight wind down. The navigation mesh helped it place new threats out of sight. [The AI Systems of Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
- **Papers, Please**: Make the dull action pleasant to do, tie pay to it, then add rules and people whose papers force a judgment. [Road to the IGF: Lucas Pope's Papers, Please](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-)
- **Lemmings**: Gary Timmons made easy versions of hard levels by giving more skills, added new levels as simple as digging down, and ordered them into a smooth curve. [Classic Game Postmortem: Lemmings](https://www.youtube.com/watch?v=ybs5FR-uUNI)
- **SpaceChem**: Give a set of tools that combine, a precise goal and an empty space, check that each goal is different, and show players histograms of how others did instead of a leaderboard. [Ahead of the Curve: The SpaceChem Postmortem](https://www.youtube.com/watch?v=lH7gL3ivgFA)
