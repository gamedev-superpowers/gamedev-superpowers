# State sync with a priority accumulator

Also called: priority accumulator, state synchronization priority, replication priority, network update priority, priority scheduling, weighted fair queueing, object prioritization, bandwidth prioritization, NetPriority, GetNetPriority, fair share scheduling, starvation in state sync.

Send what matters most without starving everything else. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/state-sync-priority/

## Symptoms

- some networked objects stop updating
- far away objects drift out of sync on clients
- resting props never snap back to where the server has them
- link is saturated but half the objects are stale
- the same actors always win the snapshot

## Use it when

Use it inside state synchronization when a client has more moving objects than fit in its packet at the tick rate you want, especially when importance changes with view, distance or interaction. Run interest management first so the bank only covers objects this client is subscribed to. Do not use it for deterministic lockstep or rollback, which exchange inputs instead of state; if every relevant object already fits in every packet, plain updates, on-change updates or delta-compressed snapshots are simpler.

## Not when

Do not add a priority bank when every relevant object already fits in each packet: send all of them, send on change, or use delta compression. It does not replace interest management (filter to the relevant set first) and it does not fit deterministic lockstep or rollback games, which send inputs rather than state. If your objects rarely change, an on-change or event path costs less than a tick scheduler.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The score: distance, view direction, threat, recent interaction, ownership
- Accumulation, so a low score is still sent in the end
- Bytes per packet and packets per second
- Size of each object's update: precision and which fields
- Which objects are considered at all: interest management comes first
- How the receiver smooths the gaps between updates

## Shipping bar

What a shipped version does that a first working version leaves out: Bungie scores every object for every client, on relevance and on how much it matters to that player: how close it is, whether they are looking at it, whether it can hurt them, whether they damaged it recently. A packet is filled from the top of that list. A body they just dropped is updated as often as possible for the few seconds they watch it fall, a falling gun right in front of them gets little, and special cases were added from player reports, such as their own thrown grenade.

Signs of the first-try version, to look for in a render or a run:
- Every object is sent at the same rate whatever the camera sees
- An enemy aiming at the player updates no faster than a box across the map
- A ragdoll or grenade the player is watching stutters while unseen objects use the bandwidth
- Raising the object count makes all of them lag together
- The priority cannot be inspected: there is no view of why an object was or was not sent

From [I Shot You First: Networking the Gameplay of HALO: REACH](https://www.youtube.com/watch?v=h47zZrqjgLc).

## Targets and checks

Run at least 60 s with more high-priority objects than packet slots and log, per object, the time since its last sent or received update and its extrapolation error against server truth. Assert the oldest age stays bounded: for a background object that is roughly the relevant object count divided by the background share of updates per tick, times the tick period. Compare with a top-priority-only scheduler and confirm no object waits forever. Assert every packet stays within the byte budget and contains at most the k highest banks. Then run with 5% loss and check that a recently rested object keeps elevated priority until an acknowledgement arrives. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each replicated object a priority weight and a float bank per connection. Each tick add the weight to the bank (for example 1,000,000 for the owned player, 100 for objects being interacted with, 10 for visible moving objects, 1 for idle ones), sort by bank descending, and write state updates while they fit the byte budget: packet rate times allowed bits per second, minus header bytes. Reset the bank to zero only for objects whose update was written; objects that did not fit keep their credit into the next tick. With variable-size updates, skip one that does not fit and try the next. Keep an object's weight raised after a state change such as coming to rest until an update carrying it is acknowledged. Log each object's time since its last sent update and its extrapolation error; the oldest age must stay bounded as the run grows.

- **Unity:** Netcode for Entities has this built in: it multiplies the Importance set on GhostAuthoringComponent by the ticks since the ghost chunk was last sent, fills the packet from the top, and GhostImportance lets you scale by distance. Netcode for GameObjects has no per-object priority: NetworkTransform sends deltas past a threshold plus one full sync per second when Use Unreliable Deltas is on, so for custom state schedule and budget your own updates per tick.
- **Unreal:** Set AActor::NetPriority (APawn defaults to 3.0, AActor to 1.0) and tune the rates with SetNetUpdateFrequency and SetMinNetUpdateFrequency. AActor::GetNetPriority scales the base priority by distance, view and time since the actor was last replicated, which is the engine's protection against starvation; override it only when you need your own weighting. Iris does not use it: there you configure prioritizers.
- **Godot:** MultiplayerSynchronizer sets replication_interval (always mode) or delta_interval (on-change mode) and visibility filters, with no built-in per-object priority. Keep a bank per synchronized object in your own script and choose which properties or RPC updates go out on each server tick.

## Traps

Sorting by current priority instead of the running bank, so the same busy objects win every tick and the rest starve. Resetting the bank of objects that did not fit in the packet; their saved credit is exactly what earns them a turn later. Dropping an object to idle priority the moment it stops or changes state, before an update carrying that new state is acknowledged, which leaves its client extrapolating the old motion. Banking objects before interest management has filtered the client's relevant set. Treating the weights as send rates; only their ratio matters, so 10 against 1 gives roughly ten times the update share, not ten updates per second. Stopping at the first variable-size update that does not fit instead of skipping it and trying the next.

## In VR

Bundle a remote avatar's head and hands under one priority weight so all three poses update together; the local player's hands stay local.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [State Synchronization](https://gafferongames.com/post/state_synchronization/) (Glenn Fiedler, 2015). The technique with worked numbers: state updates that carry velocity, a priority accumulator, a bandwidth limit, skip-if-it-does-not-fit packing and resetting only the objects that were sent.
- [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) (Glenn Fiedler, 2014). The strategy state synchronization departs from: send every object in every snapshot and let clients interpolate. Read it when deciding between the two.
- [Actor Priority in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/actor-priority-in-unreal-engine) (Epic Games, UE 5). How Unreal shares a saturated connection: NetPriority is only a ratio, and GetNetPriority folds in distance, view and time since the actor was last replicated.
- [NetworkTransform](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.13/manual/components/helper/networktransform.html) (Unity Technologies, 2025). Unity's built-in transform sync: threshold-gated delta updates, interpolation, and rolling tick slots that spread a full axis sync over one second.
- [MultiplayerSynchronizer](https://docs.godotengine.org/en/stable/classes/class_multiplayersynchronizer.html) (Godot Engine contributors, Godot 4). The replication_interval and delta_interval properties plus visibility filters: what Godot schedules for you and what it leaves to your own script.
- [I Shot You First: Networking the Gameplay of HALO: REACH](https://www.youtube.com/watch?v=h47zZrqjgLc) (David Aldridge (Bungie), 2011). A shipped shooter's priority system: what raises an object's score for each client, and the special cases players forced.

Shipped games:

- **Teardown**: Make every object its own small voxel volume, draw it by marching rays inside its box, and keep a one-bit copy of the world for shadows. [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ)
