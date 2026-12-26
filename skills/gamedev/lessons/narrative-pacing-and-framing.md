# Narrative pacing and framing

Also called: pacing, intensity curve, AI director, peak-end rule, framing, safe room, tension and release, roguelite, narrative beats.

Quiet after the fight, and a reason to try again. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/narrative-pacing-and-framing/

## Symptoms

- combat is nonstop and tiring
- game feels slow and boring in the middle
- story is drowned out by action
- players skip all the dialogue
- dying feels like wasted time
- every level has the same rhythm
- ending feels flat

## Use it when

Plan pacing for anything longer than a few minutes. Put story, tutorials and choices in the valleys, where the player can listen. Use an authored sequence when the beats must land exactly and a director when runs repeat and players differ in skill. Reach for framing wherever players repeat or fail a lot.

## Not when

Do not tune pacing by adding enemies everywhere. Do not let a director remove set-piece fights the story depends on. Do not force story into a scene the player replays after each death. Do not copy another game's phase lengths without watching your own players.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Encounter density and timing
- Length and content of quiet stretches
- Where story sits relative to fights
- Space: corridors, open areas and travel time
- Music and light that signal the phase
- Framing of failure and repetition
- The last few minutes: what the player leaves with

## Shipping bar

What a shipped version does that a first working version leaves out: Pacing follows a measured intensity for each player that rises with stress and decays only while they are not engaged. The director builds to a peak, sustains it 3 to 5 seconds, waits for a natural break, then relaxes for 30 to 45 seconds or until the team has moved far enough on. Boss encounters are left outside the system.

Signs of the first-try version, to look for in a render or a run:
- Encounters arrive on a fixed timer whatever just happened
- Relief begins while enemies are still attacking
- Story lines play during combat and are lost
- Every run peaks in the same places

From [The AI Systems of Left 4 Dead](https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf).

## Targets and checks

Log intensity, phase and story events over time for several runs and plot them: peaks must be followed by release, and runs must not all peak at the same moments. Count story lines that started during combat. Time from death to control. Ask testers to draw the level's ups and downs afterwards and compare with the chart.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Chart the intended intensity over a level or run before building it: build, peak, release, and where story is delivered. Put dialogue, reveals and choices in the low points and let combat interrupt or delay them. For repeatable content, implement a director: a per-player intensity value raised by damage, near kills and other stress, decaying only when not engaged, driving phases build up, sustain peak, peak fade and relax with a minimum length each. For authored content, shape intensity with space (safe rooms, travel, views) and gates. Frame repetition and failure in the fiction: vary the lines by cause of death and progress, never repeat one back to back, and keep restart short.

- **Unity:** Author fixed beats with Timeline. A director is a plain component holding intensity and phase that spawners and dialogue query.
- **Unreal:** Author fixed beats with Sequencer. Run the director's phases in a StateTree or a world subsystem that spawners and dialogue query.
- **Godot:** A director autoload that emits a signal on phase change. AudioStreamInteractive moves between music clips through a transition table when the phase changes.

## Traps

Playing story lines over gunfire. A quiet stretch with nothing in it, which reads as a bug. Every level peaking in the same spot. Relief that starts while enemies are still attacking. A long unskippable scene placed right before a hard fight, so it is watched again on every death. Framing failure with one line that the player hears fifty times.

## In VR

Peaks are stronger and tire the body faster. Make relief longer than on a flat screen, never move the camera for a story beat, and leave a place to stand still.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The AI Systems of Left 4 Dead](https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf) (Michael Booth, 2009). The intensity estimate and the four phases, in the section on adaptive dramatic pacing.
- [Pacing Storylet Structures](https://emshort.blog/2020/01/21/pacing-storylet-structures/) (Emily Short, 2020). Controlling tension when the player chooses the order: open stretches, tight ones and gates.
- [Peak-End Effects on Player Experience in Casual Games](https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p5608-gutwin.pdf) (Carl Gutwin, Christianne Rooke, Andy Cockburn, Regan L. Mandryk, Benjamin Lafreniere, 2016). What players remember of a session when only the order changes.
- [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf) (David Speyrer, Brian Jacobson, 2006). Pacing tuned by watching outside players in small steps without giving them hints.
- [How Supergiant weaves narrative rewards into Hades' cycle of perpetual death](https://www.gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death) (Alissa McAloon, 2020). Greg Kasavin on a story that treats dying as part of it.
- [Independent Games Summit: Sparking Curiosity-Driven Exploration Through Narrative in 'Outer Wilds'](https://gdcvault.com/play/1027008/Independent-Games-Summit-Sparking-Curiosity) (Kelsey Beachum, 2021). Keeping players moving with questions instead of missions, at a pace they set.

Shipped games:

- **Firewatch**: Cut the story into days, treat whatever the player does as part of it, and have characters react to talk and to physical actions, so that paths the designers cannot block still make sense. [Interactive Story Without Challenge Mechanics: The Design of Firewatch](https://www.youtube.com/watch?v=RVFyRV43Ei8)
