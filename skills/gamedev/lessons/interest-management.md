# Interest management

Also called: relevancy, area of interest, AOI, network culling, NetCullDistanceSquared, Replication Graph, Iris, NetworkShow, NetworkHide, visibility filter, bandwidth reduction, network LOD.

Which entities need an update?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/interest-management/

## Symptoms

- bandwidth spikes in crowds
- players pop in near a boundary
- replication graph sends too much

## Use it when

Use when world size grows faster than what one player can interact with. Keep party status and global objectives on separate channels.

## Not when

Do not add it when every client can see nearly everything anyway: small arenas, board or card games, or a few hundred entities with modest player counts. Measure bytes per client first; if it is already within your bandwidth budget with plain broadcasting, leave it. Keep global state (scoreboard, objectives, party status) on a separate always-on channel. It reduces bandwidth and client cost, not latency, and does not help when the server's own simulation is the bottleneck. In a crowd everyone is inside the radius, so distance alone cannot help there: also cap the number of entities per client, or send far ones less often with a priority accumulator.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Relevance rule: distance, visibility, team, ownership
- Data structure: a check per pair, or shared lists by cell and class
- Cell size and relevance radius, against how far a player can see
- Hysteresis, so objects at the edge do not flicker in and out
- Update rate by distance for what stays relevant
- What happens when an object becomes relevant again

## Shipping bar

What a shipped version does that a first working version leaves out: Fortnite Battle Royale serves about a hundred clients in a world of thousands of actors, too many to test each actor for each connection every frame. Epic's Replication Graph keeps persistent lists that connections and frames share: a 2D grid holds what is visible from each cell, so a client looks up its cell, and other nodes hold what is always relevant or tied to particular players, each class of object routed by how it behaves.

Signs of the first-try version, to look for in a render or a run:
- Server replication time grows with clients times objects
- Every connection repeats the same distance checks on the same objects
- Static and always-relevant objects are re-evaluated like moving ones
- An object that a player must always know about, such as a teammate, vanishes with distance

From [Replication Graph Overview and Proper Replication Methods](https://www.unrealengine.com/tech-blog/replication-graph-overview-and-proper-replication-methods).

## Targets and checks

Log outbound bytes per client per second with N entities spread over the world (try 1,000), once with broadcasting and once filtered. In the crowded area assert each client stays under your budget, and the sent entity count equals the number inside the radius plus your gameplay rules. Walk an observer back and forth over the edge for 30 s and assert no more than about two spawn or despawn events per crossing (wider exit radius works). Assert a newly revealed entity arrives with its full baseline on the same tick. Repeat with 150 ms latency and 2% loss. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each connection and each network tick, collect candidates from a spatial grid, filter them by distance and by gameplay rules (own team always, enemies you may see, loud events in a wider radius) and keep the set from the previous tick. Subscribe inside the enter radius and unsubscribe only beyond an exit radius about 10% larger. Send a full baseline when an entity enters the set, changes while it stays, and a despawn when it leaves. Set the enter radius a little beyond what the player can see, so nothing pops in on screen. Measure bytes per client in the most crowded area.

- **Unity:** In Netcode for GameObjects return visibility from NetworkObject.CheckObjectVisibility at spawn and call NetworkShow and NetworkHide when it changes. NetworkShow spawns the object on that client with its current NetworkVariable values, so no extra snapshot is needed.
- **Unreal:** Start with actor relevancy: SetNetCullDistanceSquared, and override IsNetRelevantFor for gameplay rules. For large actor counts use Replication Graph, or Iris filtering and prioritization if you opt into Iris (Iris does not support Replication Graph).
- **Godot:** On each MultiplayerSynchronizer turn public_visibility off, then use set_visibility_for when a peer changes cells, or add_visibility_filter with update_visibility. MultiplayerSpawner follows the same visibility, so hidden nodes are despawned on that peer.

## Traps

A single threshold can repeatedly spawn and remove entities. Use a wider exit radius. The demo isolates one threshold and assumes 40 payload bytes per entity per tick, excluding headers and initial baselines.

## In VR

Group the head and hands of a remote avatar so they appear together. Keep tracking local.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Actor Relevancy](https://dev.epicgames.com/documentation/unreal-engine/actor-relevancy-in-unreal-engine) (Epic Games, UE 5, Relevancy checks). Shows how owner and distance rules interact per connection.
- [Interest management for distributed virtual environments](https://doi.org/10.1145/2535417) (Elvis S. Liu & Georgios K. Theodoropoulos, 2014, ACM Computing Surveys · spatial filtering). Compare ways to partition space and select recipients.
- [Multiplayer Game Programming: Architecting Networked Games](https://www.informit.com/store/multiplayer-game-programming-architecting-networked-9780134034300) (Joshua Glazer, Sanjay Madhav, 2015, Chapter 9, Scalability (object scope and relevancy, server partitioning)). Practical techniques for spatial relevancy, update priority queues and packet budgets.
- [State Synchronization](https://gafferongames.com/post/state_synchronization/) (Glenn Fiedler, 2015). Priority accumulators that decide which objects fit in each packet.
- [Replication Graph Overview and Proper Replication Methods](https://www.unrealengine.com/tech-blog/replication-graph-overview-and-proper-replication-methods) (Epic Games, 2018). How Fortnite Battle Royale stops testing every object against every connection: persistent, shared lists such as a grid of what each cell can see.

Shipped games:

- **Destiny**: A public area can outlive the player hosting its physics. Bungie split activity logic from local simulation so players could move between encounters and the physics host could change. [Shared World Shooter: Destiny’s Networked Mission Architecture](https://www.gdcvault.com/play/1022247/Shared-World-Shooter-Destiny-s)
- **Fortnite Battle Royale**: Persistent graph nodes reuse lists of relevant actors across frames and connections. Look at the grid node to see how a server avoids repeated distance tests. [Replication Graph Overview and Proper Replication Methods](https://www.unrealengine.com/tech-blog/replication-graph-overview-and-proper-replication-methods)
