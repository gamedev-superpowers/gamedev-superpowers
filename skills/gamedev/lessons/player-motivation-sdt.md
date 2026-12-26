# Player motivation and self-determination theory

Also called: self-determination theory, SDT, intrinsic motivation, autonomy, competence, relatedness, PENS, player motivation, player experience of need satisfaction.

Autonomy, competence and relatedness keep people playing. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/player-motivation-sdt/

## Symptoms

- players stop after the rewards run out
- players say they play because they have to, not because they want to
- a feature is used only when required
- retention drops after the tutorial

## Use it when

Use it when players drop off even though the rewards are generous, when a feature is used only because it is required, or when choosing between adding more rewards and adding more choice. It applies to single-player games too: companions and characters can meet relatedness.

## Not when

Do not use SDT language to justify manipulative retention design such as streak punishments; those pressure players instead of serving their needs.

## Targets and checks

For every choice the game offers, run the activity once per option with the same seed and assert that at least one outcome differs. Assert that each attempt shows its result within 100 ms and that a better attempt updates the personal best. Then ask the user to run the PENS questionnaire, or a short survey on the same three needs, before and after the change, and to compare how many players come back for a second session. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Audit each core activity against three needs and fix gaps. Autonomy: offer meaningful choices (route, build, goal) that change outcomes, and avoid forcing one path. Competence: show clear, immediate feedback on how well the player did and how they improved (personal bests, landing marks, skill graphs). Relatedness: add ways to share, help or recognize other players or characters. Measure with a short validated questionnaire such as the PENS items after playtests, alongside retention.

- **Unity:** Log choices taken (route, loadout) and improvement metrics (best times, accuracy over sessions) with Unity Analytics or your own telemetry.
- **Unreal:** Track choices and skill metrics through the Analytics plugin; show personal bests in the HUD with CommonUI.
- **Godot:** Save personal bests and choice history in a user:// save file and display improvement between sessions.

## Traps

Treating more rewards as more motivation. Offering choices that do not change anything, which players see through. Hiding performance feedback, so players cannot tell whether they improved. Making social features mandatory, which hurts autonomy.

## In VR

VR adds strong relatedness through presence (seeing other players' bodies and gestures) and strong competence through physical skill; avoid making players feel clumsy by hiding feedback about what went wrong.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Motivational Pull of Video Games: A Self-Determination Theory Approach](https://doi.org/10.1007/s11031-006-9051-8) (Richard M. Ryan, C. Scott Rigby, Andrew Przybylski, 2006). Four studies applying self-determination theory to games: autonomy, competence and relatedness predicted enjoyment and future play. Introduces the PENS measure.
- [A Motivational Model of Video Game Engagement](https://doi.org/10.1037/a0019440) (Andrew K. Przybylski, C. Scott Rigby, Richard M. Ryan, 2010). A review by the same group: how games satisfy the three needs, and what that means for well-being, immersion and disordered play.
- [Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being](https://doi.org/10.1037/0003-066X.55.1.68) (Richard M. Ryan, Edward L. Deci, 2000). The core statement of self-determination theory and the evidence that external rewards can undermine intrinsic motivation.

Shipped games:

- **Outer Wilds**: Show the big hooks as physical events, let players fetch text when they want it, offer direction only to those who ask, and keep a log of what each clue proves for certain. [Sparking Curiosity-Driven Exploration Through Narrative in 'Outer Wilds'](https://www.youtube.com/watch?v=QaGu9tGCNbI)
