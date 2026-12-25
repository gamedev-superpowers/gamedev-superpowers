# Stable handles

Also called: generational index, handle, weak reference, dangling pointer, entity id, use after free, slot map, persistent id, GUID, stale reference.

Your missile is still homing on an enemy that died, or on whatever took its place. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/stable-handles/

## Symptoms

- missile starts following a different enemy
- null reference after the target dies
- pooled bullet still belongs to the old owner
- crash when an event fires for a destroyed object
- turret keeps shooting at empty space
- references are broken after loading a save
- IsValid passes but it is the wrong object
- health bar attaches to a new enemy
- client applies damage to the wrong entity

## Use it when

Use handles when something remembers an object that can die first: targets, the last attacker, an owner, a selected unit, a queued event, a network message, a timer callback. They are the natural choice when objects live in arrays or pools and get reused. Where your engine already tracks destroyed references, use that instead of building your own. For objects that live as long as the level, a plain reference is fine.

## Not when

Do not build a handle system over references the engine already tracks, unless pooling or saving needs it. Do not use handles to hide unclear ownership: something still has to destroy the object.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Generation bumped on release: what makes an old handle fail.
- Bits for the generation: how long before an old handle matches again.
- Slot reuse order: first in, first out delays reuse of any one slot.
- Reuse delay: keeps a slot empty while stale messages may arrive.
- Lookup on every use: keeping the pointer brings the bug back.
- Rule for a missing target: retarget, finish or cancel.
- Persistent id: what survives saving and loading.
- Pooling: objects that never die need their own validity check.

## Targets and checks

Destroy a target while a missile, a timer and a queued event refer to it. Spawn a replacement into the same slot and assert every old reference reads as empty. Return an object to its pool and take it out again with a holder waiting. Save with cross references, load in a fresh session and check they point at the right objects. Force the generation counter near its maximum. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Wherever something keeps a reference to an object that may be destroyed or pooled before it, store an id that can be checked, not a bare pointer or index: an index plus a generation that rises on every release, or the engine's own tracked or weak reference. Resolve it at each use, handle the empty result with an explicit rule (retarget, continue to the last position, or cancel), and do not keep the resolved pointer across frames. Pools must raise the generation on return. For save files and networking, write a persistent id assigned by you and rebuild runtime handles after every object has loaded.

- **Unity:** A destroyed UnityEngine.Object compares equal to null, through a custom == operator; a pooled, disabled object does not. Unity.Entities.Entity is an index and a version. GlobalObjectId is for authoring tools only, not for player builds.
- **Unreal:** TWeakObjectPtr observes a UObject without keeping it alive and becomes null when it is destroyed. Epic's documentation says UPROPERTY references to a destroyed actor are nulled too, but test them with IsValid instead of only against null. Raw pointers stored elsewhere are never cleared.
- **Godot:** A variable does not become null when its object is freed, so test it with is_instance_valid, not against null. weakref().get_ref() returns null once the object is gone. Resource UIDs keep resource references through renames.

## Traps

Storing the pointer you got from the lookup and using it next frame. Recycling a pooled object without raising its generation, so old handles still match. Giving a counter so few bits that it wraps while someone still holds an old handle. Saving a memory address or a runtime instance number to disk. Checking validity only when the target is first chosen. Clearing targets by hand from every holder and missing one. Forgetting that a pooled object is never destroyed, so a null check passes.

## In VR

A hand holding or aiming at an object must let go cleanly when it is destroyed or recycled, or the grab stays attached to something elsewhere in the world. Check the handle every frame the hand is closed.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Handles are the better pointers](https://floooh.github.io/2018/06/17/handles-vs-pointers.html) (Andre Weissflog, 2018, Memory safety considerations and the update). Explains the whole idea, including the counter per slot and what happens when it runs out.
- [Managing Decoupling Part 4: The ID Lookup Table](http://bitsquid.blogspot.com/2011/09/managing-decoupling-part-4-id-lookup.html) (Niklas Frykholm, 2011). Code from an engine for turning ids into objects, with a free list.
- [Doom 3: Game_local.h](https://raw.githubusercontent.com/id-Software/DOOM-3/master/neo/game/Game_local.h) (id Software, 2011, idEntityPtr). A shipped game's handle in a few dozen lines, saved games included.
- [Quake III Arena: g_utils.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_utils.c) (id Software, 2005, G_Spawn). The comment above the function says what goes wrong on screen when a slot is reused too soon.
- [Object.operator ==](https://docs.unity3d.com/ScriptReference/Object-operator_eq.html) (Unity Technologies, 2026). Why a destroyed Unity object says it is null.
- [Unreal Object Handling](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-object-handling-in-unreal-engine) (Epic Games, 2026). Which references Unreal clears for you and which it cannot see.
- [Entity](https://docs.unity3d.com/Packages/com.unity.entities@1.3/api/Unity.Entities.Entity.html) (Unity Technologies, 2026). An engine whose object id is an index and a version.
