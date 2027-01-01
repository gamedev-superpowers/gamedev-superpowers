# Fixed time, variable scope

Also called: timeboxing, appetite, Shape Up, MoSCoW, minimum usable subset, circuit breaker, planning fallacy.

Set the date and let the size of the work move. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fixed-time-variable-scope/

## Symptoms

- a task is almost done for the third week
- every deadline moves
- nothing runs from end to end until the last days
- testing and fixing are pushed past the date

## Use it when

Use it for work you roughly understand but cannot estimate well, and whenever a date cannot move: a jam, a festival, a season, a platform deadline. Where nobody yet knows if the idea works at all, spend a time-limited experiment on it first.

## Not when

Do not fix the date and the full list together. Do not put a time box around work whose central question is still open as if it were ordinary building: run a short experiment first, with its own limit.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- appetite: how much time the thing is worth
- share of musts: how much can still give
- order: one complete piece first, then widen
- cycle length
- what happens at the date: ship, stop or rethink
- interruptions: whether the people really get the time

## Shipping bar

What a shipped version does that a first working version leaves out: Must-haves kept apart from marked nice-to-haves, the work compared with what people have today instead of an ideal, cuts made by asking who would notice, and more time given only when what remains is must-have and has no open questions.

Signs of the first-try version, to look for in a render or a run:
- the date has been moved more than once with the same list
- every item is a must-have
- no part works from end to end until the final days
- testing was cut so that features could stay

From [Decide When to Stop](https://basecamp.com/shapeup/3.5-chapter-14).

## Targets and checks

At the end of the cycle, start the build from the title screen: every must works and nothing half built is reachable. Report the planned date, what was delivered and what was dropped.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When there is a date, or an estimate keeps slipping, ask how much time the work is worth before designing it. State that budget, split the work into must, should, could and not this time, keep the musts well inside the budget, and get one thin piece working from end to end first. When time runs short, drop from the bottom of the list and say what you dropped. Ask before moving the date.

- **Unity:** Keep unfinished features behind a custom scripting symbol, so a build can leave them out on the date.
- **Unreal:** Build optional features as Game Feature plugins, so one that misses the cycle can stay switched off.
- **Godot:** Gate an unfinished feature on a custom feature tag set in the export preset and checked with OS.has_feature().

## Traps

Fixing both the date and the list. Marking everything a Must. Cutting testing so that features can stay. Extending just this once, every time. Leaving the choice of what to drop to the final week.

## In VR

Put headset testing and comfort fixes among the musts and give them time inside the budget; they are not polish.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03) (Ryan Singer). Where the idea of an appetite comes from: set the time first, then shape the work to fit.
- [The Betting Table](https://basecamp.com/shapeup/2.2-chapter-08) (Ryan Singer). Six-week cycles, cool-down weeks and the rule that unfinished work is not extended by default.
- [Decide When to Stop](https://basecamp.com/shapeup/3.5-chapter-14) (Ryan Singer). How to cut while building: compare with today, mark nice-to-haves and ask who would notice.
- [Chapter 10: MoSCoW Prioritisation](https://www.agilebusiness.org/dsdm-project-framework/moscow-prioritisation.html) (Agile Business Consortium). The Must, Should, Could, Won't sorting, with the test for each and how much effort the Musts may take.
- [Get One Piece Done](https://basecamp.com/shapeup/3.2-chapter-11) (Ryan Singer). Why one finished piece early beats many half-built layers when the clock is fixed.
- [Exploring the "Planning Fallacy": Why People Underestimate Their Task Completion Times](https://bear.warrington.ufl.edu/brenner/mar7588/Papers/buehler-et-al-1994.pdf) (Roger Buehler, Dale Griffin and Michael Ross, 1994). Experiments on why people underestimate their own finishing times, and what reduces the error.
  - Verified fact: Students expected to finish their theses in 33.9 days on average and took 55.5.
- [Finishing a Game](https://makegames.tumblr.com/post/1136623767/finishing-a-game) (Derek Yu). Why a real deadline, such as a competition, forces the decisions a solo developer puts off.
