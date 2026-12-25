# Coroutines and timelines

Also called: coroutine, async await, yield, latent action, sequencer, timeline, cutscene script, cancellation token, scripted event, wait for seconds.

Write open, wait, shut from top to bottom, then handle what goes wrong in between. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/coroutines-and-timelines/

## Symptoms

- tutorial keeps playing after I die
- error about a destroyed object a few seconds after a level change
- door opens twice when I press the button fast
- cutscene skip leaves controls locked
- coroutine keeps running after I disable the script
- loading a save replays the whole intro
- script waits forever and the quest is stuck
- boss gets stuck between attack phases
- timers keep running while the game is paused

## Use it when

Use a coroutine or async function for a short sequence that waits: a door, a boss attack pattern, a tutorial prompt, a fade, a spawn wave. Use a timeline when an artist or designer needs to place things against time and scrub through them. Use a state machine instead when the behavior can be interrupted from many sides or must be saved exactly, because a named state is easy to store. Do not use either for something that simply happens every frame; an update function says that better.

## Not when

Do not use coroutines for continuous per-frame logic, or as a hidden state machine that other systems must inspect or save in detail.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Owner of the coroutine: decides when it is stopped automatically.
- Cancellation path: whether a skip or death leaves the world clean.
- Clock waited on: game time pauses, real time does not.
- Wait condition: a time, an event or a predicate, with or without a timeout.
- Re-entry rule: ignore, restart or queue a second trigger.
- Validity checks after waits: whether dead objects are touched.
- Save points: what survives a load.
- Who authors it: code for branching, a timeline for timing.
- State machine instead: easier to interrupt, inspect and store.

## Targets and checks

Trigger the sequence twice in a row. Destroy each object it touches during each wait. Skip, pause, die and change level at every step and assert that input, camera and time scale come back. Save and load in the middle of each step and check where it resumes. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write multi-step timed behavior as one coroutine or async function per sequence instead of flags and timers in update. Give each a single owner and a handle, stop the old one before starting it again, and stop it when the owner dies, the level unloads or the player dies. After every wait, check that every object used next still exists. Put cleanup that restores input, camera and time scale on every exit path. Wait on game time so pause stops it. For save and load, record a named step at safe points and restart the sequence from that step; do not serialize the suspended function unless the engine supports it.

- **Unity:** StartCoroutine and yield, with StopCoroutine; a coroutine stops when its GameObject is deactivated or the script is destroyed, not when the script is only disabled. Awaitable with destroyCancellationToken for async code. Timeline and PlayableDirector for authored sequences.
- **Unreal:** Gameplay timers for delayed calls, held by a timer handle that can be cleared. Sequencer and Level Sequence Actors for authored cinematics.
- **Godot:** await on a signal or on another coroutine; a caller that needs its result or its end must await it too. For delays, await get_tree().create_timer(seconds, false).timeout: without the false, the timer keeps running while the game is paused. Check is_instance_valid after each await.

## Traps

Using an object after a wait without checking that it still exists. Starting the same coroutine twice, so two copies fight over one door. Having no way to cancel, so a tutorial keeps talking after the player dies. Undoing nothing on cancel: input stays locked or the camera stays stolen. Waiting for an event that already happened. Assuming that disabling a script stops its coroutines (in Unity it does not). Letting a waited-on object disappear and leaving the script asleep for good. Saving in the middle and loading to the beginning.

## In VR

A sequence may move the world or show prompts, but should not take the camera from the player's head. Wait for where the player is looking or standing, with a timeout, because they may be facing away.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Unity Manual: Coroutines](https://docs.unity3d.com/Manual/Coroutines.html) (Unity Technologies, 2026). A fade written both ways shows in a minute what a coroutine is for.
- [State-Based Scripting in Uncharted 2: Among Thieves](https://www.slideshare.net/slideshow/statebased-scripting-in-uncharted-2-among-thieves/7093984) (Jason Gregory, 2009, Slides on tracks and waits). How a shipped engine let designers write scripts that sleep and signal each other.
- [Deep Dive: Creating and fine tuning the save system of Shadow Gambit](https://www.gamedeveloper.com/programming/deep-dive-the-save-system-of-shadow-gambit) (Philipp Wittershagen, 2023, Coroutines and patching). What it takes to save code that is in the middle of waiting.
- [MonoBehaviour.StopCoroutine](https://docs.unity3d.com/ScriptReference/MonoBehaviour.StopCoroutine.html) (Unity Technologies, 2026). The ways to stop one, and what does not stop it.
- [GDScript reference](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_basics.html) (Godot contributors, 2026, Awaiting signals or coroutines). The same idea with await and signals.
- [Unity's Timeline](https://docs.unity3d.com/Packages/com.unity.timeline@1.8/manual/index.html) (Unity Technologies, 2026). What a designer-facing sequence tool consists of.
- [Sequencer overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-sequencer-movie-tool-overview) (Epic Games, 2026). Unreal's multi-track editor for in-game cinematics.
