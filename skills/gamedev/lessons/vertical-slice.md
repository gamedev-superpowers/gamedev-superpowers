# Vertical slices: what they prove

Also called: vertical slice, horizontal slice, first playable, proof of concept, art bar, greenlight, tech debt.

One part at near-final quality, and what it cannot tell you. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vertical-slice/

## Symptoms

- the demo looks great and the full levels do not run
- production estimates are far off
- the art quality of the demo cannot be kept up across the game
- systems that worked alone break when combined

## Use it when

Use it when the appeal depends on things working together at finished quality, when you must learn what content costs, or when a publisher or investor asks for it. Skip it when a rough but complete draft would answer the same questions.

## Not when

Do not build a slice for a small game that a complete rough draft would answer better, and do not let a demo made for a deadline stand in for one.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- which part is sliced: typical, hardest or prettiest
- quality bar for each discipline, tied to a performance budget
- how much is faked and whether it is written down
- when it is made: before or after the core is proven
- who judges it: the team, a publisher or players

## Shipping bar

What a shipped version does that a first working version leaves out: The major systems work together and state the intended player experience, the assets are representative and fit the performance budget, the work is done in phases (working, then right, then polished) and the technical debt is counted.

Signs of the first-try version, to look for in a render or a run:
- a list of features with no experience joining them
- only ever run in the editor on a fast computer
- art that no budget could repeat
- nobody can say what is faked

From [The Vertical Slice Challenge](https://www.youtube.com/watch?v=1h4M7zDPg1Y).

## Targets and checks

Play the slice from start to end in a build on the target machine. Record frame time in the heaviest spot, hours spent per kind of asset and the list of hacks. Multiply the content cost by the amount planned and compare it with the time available.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When asked for a vertical slice, first write the questions it must answer: the intended player experience, the frame budget on the target machine, the cost of making content and the riskiest system. Pick the part of the game that stresses them, take every major system from end to end, and keep a list of what is faked with the cost of doing it properly. Report which questions it did not test.

- **Unity:** Give the slice its own Build Profile and scene list, and measure with the Profiler connected to a build on the target device, not only in the Editor.
- **Unreal:** Package the slice and record it with Unreal Insights on the target hardware; timings in the editor do not stand in for it.
- **Godot:** Export the slice with its own preset and use the debugger's profilers on the game running on the target device.

## Traps

Calling a set of features or a tech demo a slice, with no experience joining them. Using art that the target machine cannot run. Slicing the easiest corner, so that the risks never appear. Hiding the hacks and forgetting to count them. Starting before the core is fun.

## In VR

Run the slice on the headset at its required refresh rate from the first week; an art bar that misses it is not a bar.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Vertical Slice Challenge](https://www.youtube.com/watch?v=1h4M7zDPg1Y) (Greg Donovan, 2015). Vertical slices from several Volition games: what each proved, what it hid and what Donovan would do now.
- [The Vertical Slice](https://grumpygamer.com/vertical_slice) (Ron Gilbert). The case against: pay for careful preproduction and prototypes of the risky parts instead.
- [The Level Design Book: Blockout](https://book.leveldesignbook.com/process/blockout) (The Level Design Book). Where gray boxes stop working, with the Firewatch example.
- [République: Episode 1 Postmortem](https://www.gamedeveloper.com/production/r-publique-episode-1-postmortem) (Camouflaj). A slice that impressed and was still far from the truth, told by the studio that made it.
- [Get One Piece Done](https://basecamp.com/shapeup/3.2-chapter-11) (Ryan Singer). A much smaller kind of slice: one thin piece connected from screen to data in the first week.
- [Myth vs. Method](https://media.gdcvault.com/GD_Mag_Archives/GDM_June_2002.pdf) (Mark Cerny and Michael John, 2002). The neighboring idea of a publishable first playable, which asks for at least two levels.

Shipped games:

- **Deus Ex**: Designers planned a skill path, an action path and a character interaction path past problems by hand. Early playable missions showed which game systems were dull and what to cut. [Postmortem: Ion Storm's Deus Ex](https://www.gamedeveloper.com/design/postmortem-ion-storm-s-i-deus-ex-i-)
