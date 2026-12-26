# Onboarding and tutorials

Also called: onboarding, tutorial, first time user experience, FTUE, contextual hints, adaptive messaging, staggered mechanics, learn by doing, teach new players, first session.

Teach one thing when it is needed, and only what players cannot work out. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/onboarding-tutorials/

## Symptoms

- players quit in the first ten minutes
- players skip the tutorial and then ask how to play
- players never use a mechanic that was explained at the start
- a new player does not know what to do on the first screen
- the tutorial feels like homework
- experienced players complain about being held by the hand

## Use it when

Any game with rules a player cannot discover by trying things: unusual controls, an economy, several systems that interact. A game built on familiar verbs may need only a safe first room. This lesson is about what to teach and when across the whole game; the level design lesson covers how one stage teaches one mechanic.

## Not when

Don't add a tutorial for verbs the genre's players already know, or for a game whose rules appear on the first try. Don't block input to force a sequence unless a test shows players cannot find the control otherwise: the Andersen study found no engagement gain from restricting freedom. Don't answer every playtest failure with text before checking whether the interface or level caused it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- when a mechanic is introduced: whether it can be used right away
- the situation: how many wrong things the player is able to do
- defaults and prices: which choice a beginner makes first
- visual design: how much is understood without words
- hint trigger: who sees a message and who is left alone
- message length and blocking: whether it is read or dismissed
- pace of new mechanics: overload against boredom
- theme and naming: how much players already know before playing

## Shipping bar

What a shipped version does that a first working version leaves out: No section labeled as a tutorial; mechanics introduced over many levels, each just before use; the first level teaches by what it allows; hints that appear only for players showing the mistake they address; messages of one short sentence that do not freeze play.

Signs of the first-try version, to look for in a render or a run:
- A wall of text before the first input
- Every system explained in the first level
- An OK dialog that stops the action
- The same messages shown to a player who is already doing it right

From [How I Got My Mom to Play Through Plants vs. Zombies](https://www.youtube.com/watch?v=fbzhHSexzpY).

## Targets and checks

Watch five people who have never seen the game, without helping. Log, per step, the time to first successful use and whether the player uses it again unprompted. Compare a build without the tutorial step against one with it before keeping it. Count the words on screen at once and the number of blocking popups in the first session. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before writing any tutorial, list what a new player must know, and for each item say whether the game already shows it when the player tries it. Teach only the rest. Put each item in normal play right before its first use, one new thing at a time, with a level or two to use it before the next. Prefer changing the situation (one unit, one lane, one affordable choice) to adding text. Where text is needed, use one short non-blocking line that names the action, and trigger hints from what the player is doing wrong, once each, so players who are doing well never see them. Keep a way to skip and a way to look something up.

- **Unity:** Keep each hint as a ScriptableObject with its trigger condition and seen flag; log step reached and hint shown with Analytics custom events; bind prompts to Input System actions so the right button glyph shows.
- **Unreal:** Hint definitions in a Data Table or Data Assets; a subsystem that checks trigger conditions from gameplay events; UMG widgets that do not take input focus.
- **Godot:** Hint definitions as custom Resources; an autoload that listens to gameplay signals and records seen hints in the save; show text in a Control with mouse_filter set to ignore.

## Traps

A separate tutorial mode that looks like homework. Teaching every system in the first five minutes. Freezing the game for a message the player did not ask for. Several messages or popups competing at once. Teaching a mechanic long before it can be used.

## In VR

Text is harder to read and a locked camera is unsafe. Show the motion with hands or a ghost object placed where the player is already looking, and give time to try it before anything threatens them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How I Got My Mom to Play Through Plants vs. Zombies](https://www.youtube.com/watch?v=fbzhHSexzpY) (George Fan (PopCap), 2012, Minutes 6 to 11 on spacing mechanics, 18 to 23 on the sunflower price, 34 on adaptive messages). Ten concrete rules for tutorials, each with the version of Plants vs. Zombies that failed and the one that shipped.
- [The Impact of Tutorials on Games of Varying Complexity](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/chi2012.pdf) (Erik Andersen et al., 2012). Measures when tutorials help, and finds a case where a help button hurt.
- [Teaching by Design: Tips for Effective Tutorials from 'Mushroom 11'](https://www.gdcvault.com/play/1024187/Teaching-by-Design-Tips-for) (Itay Keren (Untame), 2017). Teaching an unfamiliar mechanic through playable puzzles with little hand-holding.
- [Prime, Teach, Observe: Tutorializing Innovative Mechanics](https://www.gdcvault.com/play/1020512/Prime-Teach-Observe-Tutorializing-Innovative) (Asher Vollmer, 2014). Preparing the player, helping them internalize a mechanic, and iterating on the result.
- [Teaching Complex Games: Onboarding Redesign for 'Rainbow Six Siege'](https://www.gdcvault.com/play/1034254/Teaching-Complex-Games-Onboarding-Redesign) (Marc Ballart Germ (Ubisoft Barcelona), 2024). Onboarding a very complex live game, past the first tutorial into the early player journey.
- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 31 to 35). Makes a new ability's first use easy and rewarding, trained at a moment that suits it.

Shipped games:

- **Hearthstone**: Remove each rule and check whether depth goes with it: cut phases, resource cards and tapping, keep summoning sickness, and add one cheap class power to restore choices. [Hearthstone: 10 Bits Of Design Wisdom](https://www.youtube.com/watch?v=pyjDMPTgxxk)
- **Opus Magnum**: Give a small toolset, an open task and unlimited room, so any working machine passes, then offer cost, cycles and area to players who want to improve. [Open-Ended Puzzle Design at Zachtronics](https://www.youtube.com/watch?v=U4uH1ynH3Rs)
- **Outer Wilds**: Show the big hooks as physical events, let players fetch text when they want it, offer direction only to those who ask, and keep a log of what each clue proves for certain. [Sparking Curiosity-Driven Exploration Through Narrative in 'Outer Wilds'](https://www.youtube.com/watch?v=QaGu9tGCNbI)
- **SpaceChem**: Give a set of tools that combine, a precise goal and an empty space, check that each goal is different, and show players histograms of how others did instead of a leaderboard. [Ahead of the Curve: The SpaceChem Postmortem](https://www.youtube.com/watch?v=lH7gL3ivgFA)
