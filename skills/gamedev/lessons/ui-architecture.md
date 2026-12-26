# UI architecture

Also called: MVVM, model view controller, model view presenter, data binding, view model, window manager, screen stack, virtualized list, widget pooling, immediate mode GUI.

The game holds the facts, the screen reads them, and one place decides who has the focus. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ui-architecture/

## Symptoms

- UI code is tangled with gameplay code
- deleting a HUD element breaks the game
- health bar shows the wrong value
- inventory with hundreds of items lags
- opening a popup loses controller focus
- game stutters when the HUD updates
- list rows show the wrong icon after scrolling
- a closed menu still reacts to events

## Use it when

When the same value shows in more than one place, when menus stack on each other, when screens change often, or when the game has to run without them, as on a dedicated server or in a test. A game with a score and a restart button can set two labels directly and lose nothing. Debug panels and tools are often quicker to write in immediate mode.

## Not when

Do not add view models, binding layers and a screen framework to a game with a few labels. Do not route per-frame values such as a needle or a timer through a general event bus: let that one widget read them each frame.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- direction of dependency: whether the screen can change without the game
- events or polling: how much work a still frame costs
- canvas or invalidation split: how much is redrawn for one change
- list virtualization: cost of a long inventory
- subscription lifetime: ghosts and leaks
- focus owner: whether popups return the player
- where data lives: whether widgets can be destroyed safely
- view copy for animation: show can lag without slowing rules
- retained or immediate mode: upkeep against per-frame cost
- asset loading per screen: hitch on first open

## Targets and checks

Remove the HUD and run a level: no errors. Open and close each screen twenty times and count live subscriptions: the number returns to where it was. Scroll a list of 1,000 test items end to end and compare row contents with the data. Profile a still frame: no layout or text rebuilds. Close stacked popups with a gamepad and check the focus returns to the control that opened them. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Separate interface from game: gameplay code exposes state and change events and holds no reference to any widget. Each view subscribes when shown, reads the current value at once, and unsubscribes when hidden. Send commands back through a narrow interface (equip(itemId)), never by writing state from a widget. Keep screens in one stack that routes input to the top screen, saves the focused control's id on push and restores it on pop. Write to a widget only when its value differs. For lists longer than two screenfuls, use the engine's virtualized list or a pool of visible rows plus two, bind every visual property on reuse, and keep selection by item id. Animations play from the view's own copy and never delay the game state.

- **Unity:** UI Toolkit: ListView recycles elements for visible items through makeItem and bindItem, and runtime data binding connects a data source to elements. In uGUI, put static and often-changing elements on separate Canvases, turn off Raycast Target where nothing is clicked, and pool rows.
- **Unreal:** UMG: update from delegates and event dispatchers instead of bound attributes or Tick, keep data in UObjects separate from widgets, use ListView for long lists (it makes only the entry widgets that fit on screen), and Invalidation Boxes around parts that rarely change.
- **Godot:** Signals from the game's nodes or resources, connected by the Control that shows them. Control.grab_focus moves focus and only one Control holds it; set the first one in code when a screen opens.

## Traps

Gameplay code that calls a widget by name. A copy of the health kept in the widget, which drifts from the real one. Subscribing on open and never unsubscribing, so a closed screen still reacts. Showing nothing until the first change event. Text rebuilt every frame when the number did not move. One canvas for everything. A list row that keeps the last item's glow. Focus saved as a row object that now shows a different item. Screens that call each other directly.

## In VR

The same split applies to panels in the world. Route the pointer to one panel at a time, and keep per-frame text updates on small separate surfaces.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How hard can it be: UI development at Keen Games](https://fr2.slideshare.net/julienkoenen/how-hard-can-it-be-ui-development-at-keen-games) (Julien Koenen (keen core), 2018). Ten years of UI approaches on shipped games, and what each one cost.
- [UMG Best Practices](https://www.unrealengine.com/en-US/tech-blog/umg-best-practices) (Chris Gagnon (Epic Games)). An engine programmer's way to split data, widget logic and layout, worked through on an item shop.
- [A UI System Architecture and Workflow for Unity](https://www.gamedeveloper.com/programming/a-ui-system-architecture-and-workflow-for-unity) (Game Developer community blog). A screen manager with layers and history, from a developer who used it on a released mobile game.
- [Optimization Guidelines for UMG](https://dev.epicgames.com/documentation/en-us/unreal-engine/optimization-guidelines-for-umg-in-unreal-engine) (Epic Games). Why bindings that poll are slow and what to do instead.
- [Unity UI performance optimization tips](https://unity.com/how-to/unity-ui-optimization-tips) (Unity Technologies). What one changed element costs and how to fence it off.
- [ListView](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/UIElements.ListView.html) (Unity Technologies, 2026). A virtualized list with the calls that fill a recycled row.
- [Using signals](https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html) (Godot Engine contributors). A life bar that follows health without the two knowing each other.
- [Separating View from Model](https://funkinessfactor.itch.io/adventures-of-bruce/devlog/158669/separating-view-from-model) (funkinessfactor). Why a puzzle game keeps a second model for what is on screen, so that animation can lag behind the rules.

Shipped games:

- **Hearthstone**: Pick one physical object as the frame for the whole interface, here a wooden box on a tavern table, and make menus, cards and boards move like parts of it. [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8)
