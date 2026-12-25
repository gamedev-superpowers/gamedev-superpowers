# Motion matching

Also called: Motion Matching in UE 5.4 / Pose Search, Pose Search, Pose Search Schema, Pose Search Database, Motion Matching node, Game Animation Sample Project, Learned Motion Matching, LMM, Kinematica, MxM, Motion Matching for Unity, inertialization, inertial blending, pose database, dance cards, feature vector animation, PCAKDTree.

Ask the mocap database which frame looks like now and where you want to go. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/motion-matching/

## Symptoms

- state machine for locomotion has hundreds of transitions
- character pops or slides when starting, stopping and turning
- adding a new locomotion animation means rewiring transitions
- mocap locomotion looks great in the clip but stiff in game
- character cannot turn sharply or stop on a dime without a canned animation

## Use it when

Use it for third-person locomotion with many starts, stops, turns and strafes, where a state machine would need hundreds of hand-made transitions, and when you have (or can capture) 5 to 10 minutes of structured mocap to start with. The more varied the data, the better it looks, and adding clips means adding data, not logic. Do not use it for a small move set, 2D or stylized characters, tight frame-data combat where each attack must run an exact timeline, or any game that cannot afford the memory of a raw pose database. Use a blend space plus stride warping for plain locomotion, a state machine for actions, and Learned Motion Matching only when the database outgrows memory. Motion matching also picks no gameplay events for you, so keep attacks, hitboxes and notifies in authored clips.

## Not when

Do not start here for a small move set, a 2D or stylized game, or frame-data combat: a blend space with a state machine is simpler, cheaper and exactly timed. Do not adopt it without mocap or another source of clean, varied locomotion data, because sparse data pops. Do not expect it to replace gameplay logic (attacks, hitboxes and notifies still belong in authored clips and a state machine), and if the only complaint is foot sliding, try stride warping first. The database is raw pose data, so a console or mobile memory budget may call for Learned Motion Matching or a smaller database.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Clips in the database: whether they match the speeds, turns and stops that the game asks for.
- The movement model: a prediction that no human could follow has no good match.
- Frames the search may enter: ignoring the ends and tails of clips stops it from looping a fragment.
- Weights for pose against path: smoothness against response.
- Time between searches: often enough to respond, not so often that it jitters.
- Transition method: how the difference at a jump is hidden.
- Playback speed and warping: close the last gap between the clip and the path.
- Simpler options: a blend space covers a small move set for far less work.

## Shipping bar

What a shipped version does that a first working version leaves out: Control keeps movement in code, so it works with no animation at all, and lets motion matching follow. With raw capture data, starts rarely worked, stops almost never did, and the character could stay stuck in one pose. The team edited its clips to the game's exact speeds and acceleration curves, and used a fairly traditional set of starts, stops and turns instead of a very large database. It also marked frames that the search may not jump to, such as the end of a turn, the tail after a transition and any frame where a stop has already planted both feet.

Signs of the first-try version, to look for in a render or a run:
- The character runs oddly because the search loops a short piece of the wrong clip
- It freezes in one frame at the end of a turn
- Feet slide although the matched pose looks right, because the clip's speed is not the game's speed
- More capture data was added before anyone looked at which frames the search picks

From [Take 'Control' of Animation](https://www.youtube.com/watch?v=JH69g7yA7QM).

## Targets and checks

Log search cost in microseconds at database sizes of 10, 30 and 60 minutes (brute force over 100,000 frames of 27 floats is about 2.7 million multiply-adds per search, so budget 0.1 to 0.2 ms per character per frame, averaged over the frames between searches, and accelerate beyond that. For scale, Holden's paper measured 90 µs per search over 89,480 frames of 27 features on one thread of a 3.5 GHz Xeon). During a steady straight walk assert at most 1 transition per second, a mean predicted-trajectory error under 0.25 m one second ahead, and planted-foot speed under 5 cm/s. Assert the time from stick press to 90% of target speed fits your design number (for example 0.25 s). Flag every search whose best cost exceeds the 95th percentile of the database's own match costs: those are coverage holes to capture. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement motion matching on a mocap database sampled at 30 to 60 fps. Per frame store a feature vector in character space: left and right foot position, foot velocity, hip velocity, and future root position and facing (2D) at +0.33, +0.67 and +1.0 s. Normalize each feature group by its standard deviation, then scale by a weight (start: foot position 0.75, foot velocity 1, hip velocity 1, trajectory position 1, trajectory direction 1.5). Every 0.1 s build the query from the current pose and a predicted trajectory (spring-smoothed stick input), find the nearest frame (brute force first, bounding boxes or a KD-tree after profiling), skip it if within 0.2 s of the playing frame, else transition with inertialization (half-life 0.1 s). Draw the query trajectory and the matched one.

- **Unity:** Unity 6 has no built-in motion matching. Kinematica, Unity's own experimental package, only ever had preview releases (0.8.0-preview in its docs). Third-party options exist, such as the open-source JLPM22/MotionMatching. To build your own: store features in NativeArrays, search with Burst jobs, and feed poses through the Playables API or Animation Jobs; IK from Animation Rigging runs on top. Animator transitions cannot do inertialization, so add it in the job.
- **Unreal:** Enable the Pose Search plugin. Create a Pose Search Schema (it starts with a Trajectory channel and a Pose channel on the foot bones; more channels, such as Heading and Group, add cost and memory; set Sample Rate and the Data Preprocessor, where Normalize divides each feature by its deviation), then a Pose Search Database of animation assets with a Pose Search Mode: Brute Force, PCAKDTree (the optimized mode, set Number of Principal Components) or VPTree (experimental). In the AnimGraph use the Motion Matching node with a Pose History node. Tune Blend Time, Search Throttle Time, Pose Reselect History and Use Inertial Blend. Motion Trajectory comes from the character's movement. The Game Animation Sample Project is the reference setup.
- **Godot:** No built-in motion matching in Godot 4. A community GDExtension, GuilhermeGSousa/godot-motion-matching, is listed in the Asset Library, and you can write your own: keep features in a PackedFloat32Array, search in C# or GDExtension, and write bone poses to Skeleton3D from a SkeletonModifier3D or an AnimationTree custom node. Inertialization is not built in.

## Traps

Matching the pose only and not the future trajectory, so the character picks a frame that looks right but heads somewhere else; the trajectory is what gives control. Not normalizing the feature groups, so meters swamp velocities and the weights mean nothing. Searching every frame with no preference for the frame already playing, which makes it flip between near-equal frames. Cross-fading long enough to hide the jump, which causes foot sliding; inertialization or a very short blend keeps the feet honest. Feeding raw stick input as the trajectory, which asks for turns and stops the data never contains; predict it with a spring tuned to the same speed and acceleration as the mocap. A database full of idle and straight walking, so the first sharp turn finds nothing close and pops: plan the capture so that it covers starts, stops, turns, strafes and backward steps.

## Variants

Ways to choose the next pose from captured motion, from the offline graph to the learned versions. Each row keeps the idea of reusing mocap and changes where the decision is made.

- **Motion graphs** (2002): Build a graph of allowed transitions between mocap clips offline, then walk it to follow a path. Cost: Offline graph building; cheap at runtime.. Good: Realistic motion from real data with few authored transitions.. Watch out: Transitions fixed in advance; slow to react to sudden input..
- **Motion fields** (2010): Treat the database as a field of reachable poses with a precomputed value function, so the character can react to any control in real time. Cost: Heavy precomputation and memory.. Good: Reactive control straight from raw capture, an early step toward matching.. Watch out: Complex to build and tune..
- **Motion matching** (2016): Search the database every few frames for the frame whose pose and future path best fit the query, then blend there. Cost: A nearest-neighbor search per character every 0.1 s; memory grows with the database.. Good: No transition logic, very responsive, quality grows with data.. Watch out: Needs lots of well-covered data; hard to art-direct a single frame..
- **Phase-functioned neural network** (2017): A neural network whose weights change with the gait phase predicts the next pose from the controls. Cost: Small runtime and memory, long training.. Good: Compact and smooth on rough terrain.. Watch out: A black box that is hard to edit, and new data means new training..
- **Learned motion matching** (2020): Keep the matching behavior but replace the database search and storage with three small networks. Cost: Network training offline; flat runtime memory.. Good: Scales to huge databases with the flexibility of motion matching.. Watch out: A training pipeline, and a little less exact than the database..

## In VR

In full-body VR the head and hands come from the headset and controllers, so there is no desired future trajectory to match and no pose should override tracking. Use motion matching on remote avatars' legs, driven by predicted head velocity, and never on the local camera.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1023280/Motion-Matching-and-The-Road) (Simon Clavet (Ubisoft Montreal), 2016). The talk that introduced motion matching to games: the For Honor team's declarative approach, capturing 5 to 10 minutes of running and finding the frame that matches the current pose and the future plan. Free to watch on GDC Vault.
- [Animation Bootcamp: Motion Matching: The Future of Games Animation...Today](https://www.gdcvault.com/play/1023478/Animation-Bootcamp-Motion-Matching-The) (Kristjan Zadziuk (Ubisoft Toronto), 2016). The animator's side: how a team plans a capture so the database covers a character's moves, and what changes in the animator's job. His team is credited with the dance-card idea.
- [Learned Motion Matching](https://theorangeduck.com/page/learned-motion-matching) (Daniel Holden, Oussama Kanoun, Maksym Perepichka, Tiberiu Popa, 2020). Breaks motion matching into its steps (projector, stepper, decompressor) and replaces each with a small neural network, so memory stays flat as data grows. A clear step-by-step description of the plain algorithm too.
- [Motion-Matching (Learned Motion Matching example)](https://github.com/orangeduck/Motion-Matching) (Daniel Holden, 2021). A small C++ and raylib implementation you can read in an afternoon: the 27-value feature vector, feature weights, bounding-box search acceleration, 0.1 s search timer and inertialization are all in controller.cpp and database.h.
- [Code vs Data Driven Displacement](https://theorangeduck.com/page/code-vs-data-driven-displacement) (Daniel Holden, 2021). Shows how a motion-matched character and its simulation capsule stay together, and why the trajectory you feed the search must come from a simulation with the same acceleration as the data.
- [Inertialization: High-Performance Animation Transitions in 'Gears of War'](https://www.gdcvault.com/play/1025331/Inertialization-High-Performance-Animation) (David Bollo (Microsoft), 2018). The blending method motion matching depends on: a decaying offset from the old pose instead of evaluating two animations, with the maths for vectors and quaternions. Free on GDC Vault.
- [Dead Blending](https://www.theorangeduck.com/page/dead-blending) (Daniel Holden, 2023). A simpler alternative to offset inertialization: extrapolate the old pose forward and cross-fade. Includes working code and honest notes on where it fails.
- [Motion graphs](https://doi.org/10.1145/566654.566605) (Lucas Kovar, Michael Gleicher, Frédéric Pighin, 2002). The offline ancestor: build a graph of allowed transitions between mocap clips and walk it. Read it to see what motion matching replaced with a runtime search.
- [Motion Matching in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-in-unreal-engine) (Epic Games, 2026). A full reference for the Pose Search plugin: schema channels, database search modes, blend and search-throttle settings, and the advice to use as few channels and samples as possible.
- [Take 'Control' of Animation](https://www.youtube.com/watch?v=JH69g7yA7QM) (Ilkka Kuusela, Ville Ruusutie (Remedy Entertainment), 2021, Minutes 3 to 7 and 15 to 22). What went wrong with motion matching in production, and the editing and markup that fixed it.

Shipped games:

- **For Honor**: Searching a large mocap database every few frames for the best-matching pose replaced hand-built blend trees and stayed responsive to input. [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road)
- **Far Cry 6**: Choreograph let the team search captured motion for reusable segments and stitch them together. A player could move from a walk to a jog without a separate rule for each possible starting pose. [Far Cry 6 – How AI Helped Animate Yara’s Hero](https://www.ubisoft.com/en-us/game/far-cry/far-cry-6/news-updates/27176jslYNMPt7vBfCaRQ1/far-cry-6-how-ai-helped-animate-yaras-hero)
