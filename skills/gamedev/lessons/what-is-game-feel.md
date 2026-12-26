# What is game feel?

Also called: game feel, virtual sensation, Swink, tight controls, floaty controls, responsive controls, game juice.

Why the same rules can feel tight, floaty or dead. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/what-is-game-feel/

## Symptoms

- the controls feel floaty, mushy or stiff but the numbers look fine
- the game works but feels lifeless
- playtesters say the character is hard to steer

## Use it when

Use the three layers as a checklist when someone says the controls feel wrong but cannot say why. Ask which layer fails: late or mushy response is control, sliding through or sticking to things is space, and correct but lifeless is polish. Turn-based and menu-driven games still have feel in their cursor, buttons and transitions.

## Not when

Do not start with polish when the complaint is about control: measure latency and acceleration first. Do not copy another game's numbers blindly; they depend on its camera distance, character size and level scale.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Input-to-motion latency: input polling, buffering, the frame queue and the display all add to it.
- Interrupt rules: which actions a dodge, a block or a jump can cancel, and from which frame.
- Acceleration, turn and stop times: weight against control.
- Forgiveness: coyote time, input buffers and hitboxes smaller than the picture.
- Collision response: whether a contact is answered in the same frame.
- Animation: start-up and blend lengths delay what the player sees, even when the logic has already reacted.
- Camera: follow speed, look-ahead and shake.
- Polish on contact: sound, particles, contact pause and controller vibration.

## Shipping bar

What a shipped version does that a first working version leaves out: Dreamscaper starts an attack without a blend, straight in the anticipation pose, and uses almost no acceleration on movement. Actions follow a ranking of what can interrupt what: dodge and block break out of almost any action, while attacks keep start-up and recovery. Early presses are buffered into the next action. Screen shake is much weaker when the player is hit than when an enemy is.

Signs of the first-try version, to look for in a render or a run:
- Dodge or block waits for the end of an attack
- A press during another action is lost
- Being hit shakes the screen as much as landing a hit, so the player loses sight of the fight
- Particles and shake were added while the controls still felt late

From [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4).

## Targets and checks

Inject a press at a known frame, log the first frame in which the character's velocity and then its drawn position change, and assert the motion shows within 3 frames at 60 fps (50 ms). Log the time to top speed, the time to stop, the jump height and the time to apex, and compare them with the tuning record. Capture the same scripted input with each polish switch off and on. Ask the user to have two or three people play both versions without being told which is which: a log cannot say which one feels better. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Audit feel in three layers and fix them in order. Control: measure input-to-motion latency (target under 50 ms, at most 3 frames at 60 fps) and keep acceleration, turn and stop times explicit tuning values. Space: make every contact (floor, wall, ceiling, hittable object) produce a response in the same frame. Polish: add landing dust, squash and a sound only after control and collision feel right without them. Keep a switch for each polish effect so it can be A/B tested.

- **Unity:** Keep handling values on a ScriptableObject so they can be tuned in Play Mode. Read input in Update and apply it in the same frame for kinematic controllers; a Rigidbody driven from FixedUpdate adds up to one physics step of delay.
- **Unreal:** UCharacterMovementComponent exposes MaxAcceleration, BrakingDecelerationWalking, GroundFriction, GravityScale and AirControl; tune them live with the Details panel during PIE.
- **Godot:** Put handling values in an exported Resource and apply input in _physics_process with move_and_slide(); enable physics interpolation if rendering runs faster than physics.

## Traps

Adding particles and shake to hide slow or floaty controls. Tuning feel at a different frame rate from the one players use. Changing several handling values at once, so nobody knows which one helped. Judging feel from a video instead of with the controller in hand.

## In VR

In VR the player's own head and hands are the real-time control layer; never add latency or smoothing to head tracking. Polish such as screen shake is a comfort risk; use controller haptics and sound instead.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Feel: A Game Designer's Guide to Virtual Sensation](https://www.routledge.com/Game-Feel-A-Game-Designers-Guide-to-Virtual-Sensation/Swink/p/book/9780123743282) (Steve Swink, 2008, Ch. 1 Defining Game Feel (real-time control, simulated space, polish)). The source of the three-layer definition, with measurements of classic games' controllers.
- [Game Feel: The Secret Ingredient](https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient) (Steve Swink, 2007). Swink's short article version of the idea, with Super Mario 64 and other examples of control that feels physical.
- [Principles of Virtual Sensation](https://www.gamedeveloper.com/design/principles-of-virtual-sensation) (Steve Swink, 2006). Swink's earlier essay on how input, response and context combine into the feeling of handling a virtual object.
- [Juice It or Lose It](https://www.gdcvault.com/play/1016487/Juice-It-or-Lose) (Martin Jonasson, Petri Purho, 2012). The classic live demo: one plain breakout clone gains feel one effect at a time.
- [Platformer Toolkit](https://gmtk.itch.io/platformer-toolkit) (Mark Brown (Game Maker's Toolkit), 2022). Playable sandbox that changes acceleration, jump and gravity values while you play; the quickest way to feel what each number does.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 20 to 26 on response, 30 to 40 on impact). A small team explains which animations it made instant, what may interrupt what, and where it held back the shake.

Shipped games:

- **Marvel’s Spider-Man**: Insomniac kept the physics and added assists meant to go unnoticed. The simulation swings from a pivot moved away from the wall while the web still touches it, and camera pitch and field of view change to sell the arc and the speed. [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g)
- **Thumper**: They built one smooth bending track with a vertex shader, made turns something you lean into with a held button, and tuned post-processing to lead the eye to the next cue. [Seven Years in Alpha: The Thumper Postmortem](https://www.youtube.com/watch?v=ckm8_SEIXQM)
