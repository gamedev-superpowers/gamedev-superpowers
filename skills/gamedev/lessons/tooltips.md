# Tooltips

Also called: tooltip, hover delay, grace period, popup tip, nested tooltip, item comparison, stat delta, keyword tooltip, long press, info card, safe triangle.

Answer the question the player has, without covering the thing. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tooltips/

## Symptoms

- tooltips flash when moving across the inventory
- the tooltip disappears before I can reach it
- players can't tell if an item is better
- tooltip covers the thing I'm looking at
- players never read the item descriptions
- tooltips don't work with a controller
- how to show tooltips on a touch screen
- tooltip goes off the edge of the screen

## Use it when

Use a tooltip for detail that some players want some of the time: exact numbers, what a keyword means, why a button is grayed out. Nielsen Norman Group warns against putting anything vital to a task inside one, so what everybody needs belongs on the screen. Leaving something out can be a choice too. Red Hook did not want a tooltip to say what a stressed hero in Darkest Dungeon might do, because players were meant to find out.

## Not when

Do not put anything needed to play only in a tooltip. Do not give every icon a tooltip in place of a label. Do not nest tooltips without pinning and a one-button close. Do not sum up an item in one score that ignores the effects that matter.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- open delay: flicker against feeling slow
- close grace: whether the box can be reached
- warm window: how fast a player can scan neighbors
- pinning: whether nested terms can be followed
- first line: whether the choice is answered without reading the list
- comparison target: which worn item the change is measured against
- length: whether anyone reads it
- placement rule: whether it covers what matters or leaves the screen
- trigger: hover, focus, button or long press decides who can open it

## Targets and checks

Sweep the cursor across a full inventory and count the boxes that open. Move diagonally from an item into its box ten times. Open tooltips at all four screen edges at the smallest supported resolution. Repeat with only a controller and only touch. Ask a tester which of two items they would keep and time the answer. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make one tooltip system that any widget can call with a data object, triggered by pointer hover, controller focus and touch long press. Open after a short rest, open neighbors at once while one is up, and close after a grace period that is canceled when the pointer is over the box. Place it beside the target, flip it at the safe-area edges and never cover the items being compared. Put the answer on the first line: for gear, the change against what is worn in each slot it fits, with signs and arrows as well as color. Allow pinning if terms can be nested, and close the whole stack with one button. Run its timers on unscaled time.

- **Unity:** The UI Toolkit tooltip property works only in editor UI, so build a runtime box from PointerEnterEvent, PointerLeaveEvent, FocusInEvent and FocusOutEvent. In uGUI implement IPointerEnterHandler, IPointerExitHandler, ISelectHandler and IDeselectHandler. Time it with unscaled time so it works while paused.
- **Unreal:** A widget's Tool Tip Widget follows the mouse. For gamepad focus, add your own box to the viewport from On Added to Focus Path and remove it on On Removed from Focus Path, sharing the content widget between both.
- **Godot:** Override _make_custom_tooltip on a Control for a rich box, and set the wait with gui/timers/tooltip_delay_sec. The built-in one follows the mouse, so for controller focus connect focus_entered and focus_exited and show your own.

## Traps

Opening at once, so a sweep across the bag flickers. Closing while the cursor is on its way into the box. Covering the items being compared. Working on mouse hover only. Listing internal numbers that the player cannot use. Showing better and worse by color alone. Running off the edge of the screen. No way to close a whole stack of nested boxes at once.

## In VR

Put the box beside the pointed object at a fixed readable size, not at the tip of the ray. Open it after a short dwell and keep it off the hands and the thing compared.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Timing Guidelines for Exposing Hidden Content](https://www.nngroup.com/articles/timing-exposing-content/) (Nielsen Norman Group). Concrete times for feedback, for opening on hover and for closing.
- [Tooltip Guidelines](https://www.nngroup.com/articles/tooltip-guidelines/) (Nielsen Norman Group). What belongs in a tooltip, what does not, and what touch screens use instead.
- [Understanding Success Criterion 1.4.13: Content on Hover or Focus](https://www.w3.org/WAI/WCAG21/Understanding/content-on-hover-or-focus.html) (W3C). The three conditions that keep hover content usable for people who magnify or move slowly.
- [Breaking down Amazon's mega dropdown](https://bjk5.com/post/44698559168/breaking-down-amazons-mega-dropdown) (Ben Kamens). How to tell that the pointer is heading into an open panel, so it stays open with no delay elsewhere.
- [My Elephant in the Room: An 'Old World' Postmortem](https://www.youtube.com/watch?v=VXH9_d_pDa4) (Soren Johnson (Mohawk Games), 2022, Minutes 9 to 11). A strategy designer shows tooltips that open further tooltips in a shipped game.
- [The Crusader Kings 3 team is working hard to make the game easier to learn](https://pcgamer.com/the-crusader-kings-3-team-is-working-hard-to-make-the-game-easier-to-learn) (PC Gamer). Why a grand strategy game gave its tooltips tooltips of their own.
- [Diablo 3 Patch 2.0.1 Review](https://requnix.com/diablo-3-patch-2-0-1-review/) (Requnix, 2014). A player's account of a comparison summary on items, with what it leaves out.
- [Diablo III Review: Blizzard's Return To Consoles Is A Smashing Success](https://gameinformer.com/games/diablo_iii/b/ps3/archive/2013/09/03/diablo-iii-review-console-game-informer.aspx) (Game Informer, 2013). What comparing items cost when an inventory moved from mouse to controller.
- [Tooltips (Android Views)](https://developer.android.com/develop/ui/views/components/tooltips) (Android Developers). How a long press stands in for hover on a touch screen.
- [Darkest Dungeon: A Design Postmortem](https://www.youtube.com/watch?v=0IUaGQhlPwo) (Tyler Sigman (Red Hook Studios), 2016, Minute 15). A case for leaving some things out of the tooltip on purpose.
