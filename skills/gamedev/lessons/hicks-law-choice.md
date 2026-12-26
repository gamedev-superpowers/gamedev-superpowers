# Hick's law and choices

Also called: Hick-Hyman law, choice overload, decision time, menu design, progressive disclosure, too many options, paradox of choice, cognitive load, menu depth, reduce choices, working memory, Miller's law.

Every extra option costs decision time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hicks-law-choice/

## Symptoms

- new players stall on the main menu
- players never discover advanced options
- the ability wheel is ignored in combat
- playtesters ask what to do after a long tutorial
- dialogue timers expire before players read the choices

## Use it when

Main menus, settings, dialogue choices, ability wheels, crafting screens, shop lists and onboarding. Less relevant to expert players with memorized layouts who no longer choose so much as recall positions.

## Not when

Don't cut options from menus aimed at expert players of strategy, crafting or RPG games; hide them behind search, filters or tabs instead of removing them. Don't redesign a menu that has fewer than about 7 items, or one with no time pressure such as a shop. The law covers choosing among known options, so a long unfamiliar list needs search more than fewer items.

## Targets and checks

Count the items on every screen and assert time-pressured menus have 8 or fewer and long lists are grouped in chunks of 3-5. Log time from menu open to selection and misclicks for at least 5 players, before and after the change; the median time should drop. Count new abilities unlocked in the first 10 minutes, which should stay at 2-3, and check that the default focus is the most common action. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep time-pressured choices (combat wheels, quick menus) to 4-8 options in stable positions, order other menus by frequency of use with the default focused, group long lists into chunks of 3-5 under clear headings, and move rarely used settings behind an 'Advanced' level; introduce new abilities one at a time and measure time-to-first-action in playtests.

- **Unity:** UI Toolkit with foldouts/tabs for progressive disclosure; record menu-open-to-select times with Analytics custom events to find slow screens.
- **Unreal:** CommonUI activatable widgets and tab lists for layered menus; telemetry via the Analytics plugin on menu selections.
- **Godot:** TabContainer/FoldableContainer for disclosure, focus_neighbor settings to give a stable default focus; log selection times to a CSV during playtests.

## Traps

Showing every option on the first screen. Reordering menus dynamically so positions are never learned. Grouping by internal code structure instead of player goals. Ten abilities unlocked in the tutorial. Choice timers shorter than the decision itself.

## In VR

Reading text in a headset is slower and menus float in space, so keep choices fewer and larger, place them in a fixed comfortable arc, and prefer physical selection (reaching, grabbing) over long lists.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) (Jakob Nielsen, 2006). Defer advanced or rare options to a second level; how to pick what goes on the first screen.
- [On the rate of gain of information](https://doi.org/10.1080/17470215208416600) (W. E. Hick, 1952). Choice reaction time rises with the log of the number of equally likely options.
- [Stimulus information as a determinant of reaction time](https://doi.org/10.1037/h0056940) (Ray Hyman, 1953). Shows the slope is in bits of information: frequent options are chosen faster than rare ones, not just fewer options.
- [The magical number 4 in short-term memory: A reconsideration of mental storage capacity](https://doi.org/10.1017/S0140525X01003922) (Nelson Cowan, 2001). Working memory holds about 3-5 chunks, not 7±2.
- [The magical number seven, plus or minus two: Some limits on our capacity for processing information](https://doi.org/10.1037/h0043158) (George A. Miller, 1956). The classic paper on chunking and channel capacity; read Cowan 2001 for the revised number.
- [Hick's Law](https://lawsofux.com/hicks-law/) (Jon Yablonski, 2020). One-page summary with UI examples of reducing and chunking choices.

Shipped games:

- **Hearthstone**: Remove each rule and check whether depth goes with it: cut phases, resource cards and tapping, keep summoning sickness, and add one cheap class power to restore choices. [Hearthstone: 10 Bits Of Design Wisdom](https://www.youtube.com/watch?v=pyjDMPTgxxk)
