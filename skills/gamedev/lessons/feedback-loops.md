# Positive and negative feedback loops

Also called: positive feedback loop, negative feedback loop, snowballing, rubber banding, catch-up mechanic, rich get richer, comeback mechanic.

Why some games snowball and others stay close. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/feedback-loops/

## Symptoms

- matches are decided in the first minutes
- players quit once they fall behind
- leaders complain the game punishes them
- rubber banding feels unfair

## Use it when

Use positive loops to end a game or match (an advantage that compounds toward a finish) and to reward investment. Use negative loops to keep multiplayer races and party games close, and to help a struggling single player. Check both whenever matches feel decided too early or players feel their lead was taken unfairly.

## Not when

Do not add catch-up mechanics to games where players expect pure skill comparison (speedruns, ranked esports) without making them visible and limited.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Strength of each loop: how much one success adds to the next
- Length of the match: a loop that decides at minute 5 needs a game that ends soon after
- Matchmaking and starting positions: an early gap can come from unequal players or seats, which no loop setting fixes
- Several small loops together: they add up to one strong one
- What the trailing player can still do: a real way back keeps people playing even when they rarely win

## Targets and checks

Run many simulated matches with bots of equal and unequal skill. Plot the leader-to-last gap over time and how often the leader at the halfway point wins. Aim for a target such as 'the halfway leader wins 60-75% of matches' and tune loop strength toward it.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List every rule where a player's state changes their future gains or losses, and mark each as positive (rich get richer) or negative (catch-up). Simulate or log the gap between first and last place over time; a gap that keeps growing means positive loops dominate. Tune loop strength so the game closes in a planned time window and the leader can still lose before the end. Make catch-up mechanics visible and limited so skill still decides most outcomes.

- **Unity:** Log per-player resource or position every second to analytics and graph the spread between first and last.
- **Unreal:** Record match state in a replay or with the Analytics plugin and compute the leader-to-last gap after the match.
- **Godot:** Log per-player state from a singleton timer to CSV and graph the gap curves.

## Traps

A positive loop that decides the match in the first few minutes while the game lasts thirty more. A hidden rubber band that players discover and resent. Catch-up so strong that the leader's skill does not matter. Missing that several small loops add up to one strong one.

## In VR

Same as flat games; physical fatigue can act as a hidden negative loop in long VR matches.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How Games Use Feedback Loops](https://www.youtube.com/watch?v=H4kbJObhcHw) (Mark Brown (Game Maker's Toolkit), 2018). Both kinds of loop, shown in games you may have played, and how Pyre keeps its losers interesting.
- [Engineering Emergence: Applied Theory for Game Design (PhD thesis, chapters on Machinations)](https://eprints.illc.uva.nl/id/document/11998) (Joris Dormans, 2012). Dormans' thesis formalizes feedback in game economies, with Machinations diagrams for positive and negative loops and their effects on play.
- [Rules of Play: Game Design Fundamentals](https://mitpress.mit.edu/9780262240451/rules-of-play/) (Katie Salen, Eric Zimmerman, 2003, Ch. 18 Games as Cybernetic Systems). Positive and negative feedback loops in games, including LeBlanc's examples.
- [Machinations documentation](https://docs.machinations.io/) (Machinations, 2024). Tool documentation for modelling feedback loops in a running diagram.
- [Formal Design Tools: Feedback Systems and the Dramatic Structure of Competition](http://algorithmancy.8kindsoffun.com/cgdc99.ppt) (Marc LeBlanc, 1999). The talk the lesson names. Its short rules still hold: negative feedback stabilizes a game and can prolong it, positive feedback can end it.

Shipped games:

- **NBA Jam**: A hidden modifier based on the score difference raised the odds for the trailing side and lowered them for the leader, in shots, steals, blocks, rebounds and more, to keep games close enough to pay for another period. [Classic Game Postmortem: NBA Jam](https://www.youtube.com/watch?v=Dp3Os2kk6V4)
