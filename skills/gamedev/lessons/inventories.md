# Inventories

Also called: inventory system, item stack, stack size, drag and drop UI, grid inventory, tetris inventory, backpack, encumbrance, hotbar, loot management, item database.

One set of rules moves the items, whatever moved the cursor. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/inventories/

## Symptoms

- items duplicate or vanish when dragging and dropping
- closing the inventory while holding an item loses it
- stacks merge and lose durability or enchantments
- inventory works with a mouse but not with a gamepad
- players spend too long sorting and throwing things away
- picking up an item with a full bag destroys it

## Use it when

Any game where the player keeps, compares or trades things. Skip the grid and the drag and drop when the player carries a handful of fixed items: a list, a row of quick slots or a weapon wheel is faster to build and faster to use. A grid where items have shapes is worth it only when arranging them is part of the game.

## Not when

Do not build shapes, rotation, weight and sorting for a game where the player holds a few fixed tools. Do not add a slot limit only because other games have one; name the choice it forces. Do not let the UI own item data.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- slot count: how often the player has to give something up
- overflow with a penalty instead of a hard limit: moves the decision to a calmer moment
- stack size: how many slots common materials take
- item shapes: turns storage into a packing puzzle
- separate lists for quest items, materials and equipment: less sorting, fewer trade-offs
- quick transfer, take all and sort: fewer presses per item
- drop rate of loot: how often the screen has to be opened at all

## Targets and checks

Run a few thousand random move, split and close-screen actions in a test and assert that the total count of each item id never changes except through pickup, drop, use and craft. Assert no slot exceeds maxStack and that moving into a full container returns the leftover. Save and load with an item held. Unplug the mouse and do every inventory action with a gamepad. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep inventory state in plain data, apart from any widget. ItemDef: stable string id, maxStack, category tags, and size only if the game is spatial. Stack: item id, count, instance data (wear, enchantments, custom name). Container: id, fixed list of slots (or a width and height), and an accepts rule. Put every change behind one operation, move(from, to, count), which validates first, applies both ends atomically and returns the amount moved; build pick-up, merge, split, swap, equip, loot, buy and drop on it, and return leftovers to the caller. Model the held or dragged item as a real slot owned by the player, so closing the screen, dying, saving or disconnecting has a defined result. The screen only reads containers and sends requests. Give each action a controller path: pick up and place with confirm, split a stack with a second button, one quick-transfer button with exactly one destination per screen, item details on focus and not only on hover. Keep the focused slot stable after a move. Define what happens when the inventory is full before writing pickup code.

- **Unity:** Item definitions as ScriptableObjects, stacks and containers as plain serializable C# classes. In uGUI a slot implements IBeginDragHandler, IDragHandler, IEndDragHandler and IDropHandler and calls move; ISubmitHandler on the same slot gives the controller the pick-up and place path.
- **Unreal:** Item definitions as Data Assets, container state in a component or subsystem. In UMG, DetectDragIfPressed leads to OnDragDetected, which creates a DragDropOperation carrying the source container and slot index; OnDrop calls move. The controller path calls move directly from the focused slot widget.
- **Godot:** Item definitions as Resources. A slot Control overrides _get_drag_data (return source container and index, call set_drag_preview), _can_drop_data and _drop_data (call move). Handle ui_accept on the focused slot for the controller path.

## Traps

Keeping the items in the slot widgets, so closing the screen loses the one being dragged. Writing drag and drop, double-click and the controller buttons as three separate transfers with three sets of rules. Merging two stacks that differ in wear or enchantment. Picking up an item when there is no room and destroying it. Showing what an item does only on mouse hover.

## In VR

Do not port a flat grid with drag and drop as it is. Let the hand grab and release items into sockets or a belt, or open a panel at a comfortable distance that a ray can point at, with large slots. Either way the drop calls the same move operation, and a tracking loss while holding must leave the item somewhere defined.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Never Enough Space! Redesigning the inventory system for Unexplored 2](https://www.gamedeveloper.com/game-platforms/never-enough-space-redesigning-the-inventory-system-for-unexplored-2) (Joris Dormans, 2022). A shipped slot limit that players hated, why raising it was rejected, and the penalty-slot design that replaced it.
  - Verified fact: Small items were unlimited. Bulky items had 18 slots, and many took up several, shown as slots filled by 'bulk'. In the redesign, encumbrance still fills slots, but the player may put items there and is slowed down instead.
- [Luanti Lua API](https://raw.githubusercontent.com/luanti-org/luanti/master/doc/lua_api.md) (Luanti contributors, 2026, Inventory, InvRef and ItemStack). A real data model: lists of item stacks, leftovers, per-stack metadata, swapping and callbacks that allow part of a move.
- [Friday Facts #191 - Gui improvements](https://www.factorio.com/blog/post/fff-191) (Wube Software, 2017). The Factorio team lists what was confusing about two inventories and shift-click transfer, and what they proposed.
- [Take a peek at Diablo 3's new menu system, controls for PS3/PS4](https://www.engadget.com/2013-05-16-take-a-peek-at-diablo-3s-new-menu-system-controls-for-ps3-ps4.html) (Engadget, quoting Blizzard developers, 2013). Blizzard on rebuilding the inventory screens for a controller instead of porting the PC ones.
- [Best Practices For Bringing Your Unity Game To Steam Deck](https://80.lv/articles/best-practices-for-bringing-your-unity-game-to-steam-deck) (Josh Steinhauer-Li, interviewed by David Jagneaux, 2026). Where an indie RPG's mouse screens broke on a controller: two inventories side by side and hover tooltips.
- [Control](https://docs.godotengine.org/en/stable/classes/class_control.html) (Godot Engine contributors, 2026). The three drag and drop callbacks and the drag preview.
- [Supported Events](https://docs.unity3d.com/Packages/com.unity.ugui@2.0/manual/SupportedEvents.html) (Unity, 2026). Which interfaces receive the start, movement, end and drop of a drag.
- [Creating Drag and Drop UI in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-drag-and-drop-ui-in-unreal-engine) (Epic Games, 2026). Detecting a drag in UMG and passing data with a DragDropOperation.

Shipped games:

- **Dead Space**: Put health on the character's back and menus in the world, under fixed rules: the character stays on one side, important items stay low enough to be seen, and each color means one thing. [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc)
