# Boss fights

Also called: boss fight, boss battle, phases, phase transition, attack patterns, boss arena, telegraph, retry, runback, checkpoint before boss, enrage, damage window, punish window, boss AI.

Build one fight the player can read, learn and want to try again. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/boss-fights/

## Symptoms

- boss feels unfair
- players die and do not know why
- boss fight is a slog
- boss is too easy
- players quit at the boss
- the second phase is just more health
- the walk back is annoying
- boss gets stuck or spams one attack

## Use it when

A boss earns its cost at the end of a chapter, to test what was just taught, or as the center of a game built around duels. When a fight only needs to be harder than usual, a mixed group of normal enemies in a good arena is cheaper and often better.

## Not when

Don't add a boss where a scripted set piece or a good normal encounter gives the same moment for less work. Don't add phases to lengthen a fight. Don't lower boss health when the complaint is that attacks cannot be read: fix the tells first. Don't force one retry rule on games whose pleasure is preparation or endurance.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- tell length and clarity: whether a death teaches
- recovery windows: when the player may attack
- phase count and what each adds: length and variety
- boss health per phase: time to clear a phase
- arena size, cover and hazards: which answers work
- move selection and randomness: whether it can be learned
- distance and time back to the fight: cost of a death
- progress shown: whether another try seems worth it
- player resources at restart: whether a retry starts fair
- difficulty or skip option: who gets past

## Targets and checks

Watch people who have never seen the fight and record deaths per phase, the move behind each death and whether they can say what hit them. Time from death to control of the character. Trigger every move from the arena's corners and check the tell is on screen or audible. Play it with a bot or a debug command that repeats each move to find attacks with no safe spot. Have someone other than its author beat it, then check how far first-time players get before quitting. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Start from a sentence: the skill this fight tests and where the player learned it. Build each phase as data: entry threshold, move list, arena changes. Each move has windup, active and recovery, a distinct tell that is visible from anywhere in the arena (with a sound if it can come from off screen), and a punishable recovery. Choose the move, then position for it, avoid the same move twice in a row, and limit random variation so it can be learned. Show progress during the fight or on death. Put the restart close, skip the seen intro, and restore full resources. Add debug commands to start at any phase, repeat one move and toggle invulnerability, and log each attempt: phase reached, the move that did the last hit, seconds survived.

- **Unity:** Phases and moves in ScriptableObjects; drive the boss with an Animator or a state machine with Animation Events for hit frames; a debug menu that loads the fight at a phase.
- **Unreal:** Behavior Tree or State Tree per phase, moves as Animation Montages with AnimNotifyStates for hit windows, phase data in Data Assets; console commands to jump to a phase.
- **Godot:** Resources for phases and moves, AnimationPlayer method tracks for hit windows, a state machine node; a debug key that restarts at a chosen phase.

## Traps

An unreadable or off-screen attack that kills. A health bar padded with phases that repeat the first. The hardest and longest section at the end. A long runback or an unskippable cutscene before every retry. Invulnerable stretches in which the player only waits. Tuning against the designer's own skill.

## In VR

A large boss above head height strains the neck and attacks from behind are unseen. Keep tells in front or give them positional sound, and do not move the player in scripted knockbacks.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Boss Up: Boss Battle Design Fundamentals and Retrospective](https://www.youtube.com/watch?v=48Ymh4Ge5j8) (Itay Keren (Untame), 2018, Minutes 16 to 51). Skill tests, arenas, readable attacks, showing progress and why phases should not only lengthen a fight.
- [Game Design Deep Dive: One-hit kills in Titan Souls](https://gamedeveloper.com/design/game-design-deep-dive-one-hit-kills-in-i-titan-souls-i-) (Mark Foster, 2015). Why the walk back to each boss was kept, and who it did not suit.
- [How Studio MDHR Builds A Cuphead Boss](https://gameinformer.com/feature/2022/12/27/how-studio-mdhr-builds-a-cuphead-boss) (Game Informer, interview with Chad and Jared Moldenhauer, 2022). One boss from idea to phases, and why the last phase is kept short of the hardest.
- [Compared to Hollow Knight, Silksong reworked how the bosses pick their attacks](https://www.gamesradar.com/games/platformer/compared-to-hollow-knight-silksong-reworked-how-the-bosses-pick-their-attacks-and-suddenly-i-realize-why-i-got-crushed-so-often) (GamesRadar+, quoting William Pellen (Team Cherry), 2025). Choosing the attack first and then moving into place, and how that changes the pressure.
- [Remnant 2 devs did no-hit runs to test their bosses](https://www.pcgamer.com/au/remnant-2-devs-did-no-hit-runs-to-test-their-bosses-if-you-could-beat-it-the-first-time-it-was-too-easy/) (PC Gamer, quoting an Exputer interview, 2023). A team's own test for bosses it built to be hard.
- [Bloodstained's designers had to defeat the bosses they made without taking a hit](https://www.pcgamer.com/uk/bloodstaineds-designers-had-to-defeat-the-bosses-they-made-without-taking-a-hit) (PC Gamer, quoting Koji Igarashi, 2019). A rule that proves each boss can be beaten cleanly.

Shipped games:

- **Cuphead**: Play the fight with block art first, lock attack timing while the drawings are rough, make each wind-up change shape, color and perspective, and play 24 fps drawings inside a 60 fps game. [Cuphead's Animation Process and Philosophy](https://www.youtube.com/watch?v=RmGb-jU3uVQ)
