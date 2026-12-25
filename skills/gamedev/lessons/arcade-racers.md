# Arcade racers

Also called: arcade racing, kart racer, drift boost, mini turbo, rubber banding, catch-up mechanic, sense of speed, boost meter, racing line, track design, race AI.

Make the daring line the fast one, and keep a rival in sight. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/arcade-racers/

## Symptoms

- my racing game feels slow
- nobody uses the drift
- drifting feels like steering on ice
- the AI is rubber banding and it feels like cheating
- I am always far ahead and racing alone
- I make one mistake and can never catch up
- players crash into corners they could not see
- the track is hard to read at high speed
- boost does not feel like anything

## Use it when

When the fun is nerve and rhythm more than car handling: short races, one or two inputs beyond steering, mistakes that cost seconds and not the race. If players want to learn what a real car does, build a simulation and leave out boost and catch-up. If the fun is hurting rivals with items, the catch-up can live in the items, but then tune it as item design.

## Not when

Don't add rubber banding or catch-up to time trials, ranked play or a game that sells itself as a simulation. Don't raise top speed to fix a slow feeling before adding reference objects and camera response. Don't let catch-up change rival grip or engine power beyond what the player's car has. Don't add motion blur as the main source of speed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- drift payout: whether sliding beats braking
- drift start and hold: whether new players try it
- boost feedback: whether the reward is noticed
- camera distance and field of view: how fast it feels
- objects near the road: what the eye measures speed against
- engine, wind and boost sound: speed you can hear
- corner width and banking: how forgiving a line is
- sightline into the next corner: time to react
- rival skill range: who can still keep up
- rival target script: when the pack is near
- cost of a wall hit: whether one mistake ends a race

## Shipping bar

What a shipped version does that a first working version leaves out: Rivals follow a designed race: groups aim for positions relative to the player that shift from start to finish, and their driving skill moves only inside limits set by difficulty, where a first version raises the speed of whoever is behind.

Signs of the first-try version, to look for in a render or a run:
- rivals pass at speeds the player's car cannot reach
- the whole field sits in one clump behind or ahead

From [The Pure Advantage: Advanced Racing Game AI](https://gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai).

## Targets and checks

Time laps with and without drifting: the drift line must win once learned. Count drifts and boosts per lap for a new player. Log each rival's distance to the player every second across races by a weak and a strong driver, and look for rivals that never come back or never leave. Ask players whether the AI cheated. Watch crashes by corner to find the ones seen too late. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build in this order and test each step before the next. One car on an empty plane that is pleasant to steer. A drift that is easy to start and that pays: charge while sliding, show the charge on the wheels, release into an instant boost, start with 1.5 seconds. A bare road ribbon with edge stripes and poles, driven for lap time before any art. A chase camera whose distance and field of view react to speed and boost. One rival, then a field: give each a target distance ahead of or behind the player that changes over the race, and steer its driving skill toward it inside per-difficulty limits, never its physics. Then wider corner entries, landmarks and art.

- **Unity:** Cinemachine camera with field of view driven by speed; the Splines package for the track centerline and distance along it; WheelCollider, or your own raycast car for arcade handling.
- **Unreal:** Chaos Vehicles for the car or a custom pawn; a Spline Component for the track and distance along spline; field of view on the Camera Component and Camera Shake for boost.
- **Godot:** A RigidBody3D with RayCast3D wheels, or VehicleBody3D for a first pass; Path3D with Curve3D.get_closest_offset for race progress; Camera3D fov for the speed effect.

## Traps

A clean braking line that beats the drift, so nobody slides. A boost that arrives with no sound or light. Rivals that teleport or outrun what your car can do. All rivals bunched in one pack, or one that pulls away for good. A blind corner at top speed. Scenery that competes with the edge of the road. A camera bolted so stiffly to the car that sliding and accelerating look the same.

## Build it in this order

1. A car on an empty plane. Done when testers drive in circles for a minute without being asked.
2. The drift, its glow and its boost. Done when a lap with slides beats a lap without them.
3. A bare road with stripes and poles. Done when nobody crashes into a corner they saw too late.
4. The camera, the wind and the engine sound. Done when testers guess a higher speed than the real one.
5. One rival, then the field. Done when a weak and a strong driver both have company.
6. Wider corners, landmarks and art.

## In VR

Field of view changes and a camera that swings in drifts cause sickness. Keep the lens fixed, keep the horizon level, give a cockpit frame, and sell speed with sound and close objects.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Pure Advantage: Advanced Racing Game AI](https://gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai) (Jimenez (Black Rock Studio), Rubber Band to Implementation). Why plain rubber banding was rejected for Pure and what replaced it, with group distances and the mistakes made on the way.
- [Disney Speedstorm Dev Diary: Drift Mechanics](https://disneyspeedstorm.com/news/disney-speedstorm-dev-diary-drift-mechanics) (The Disney Speedstorm team). One drift boost with its charge time, its payout and the feedback fix that a beta forced.
- [How Formula Fusion Nailed the Feeling of Fast](https://www.unrealengine.com/developer-interviews/how-formula-fusion-nailed-the-feeling-of-fast) (PCGamesN, interview with R8 Games). Camera, stripes and poles for speed, a bare track tested first, and art saved for slow corners.
- [Simulated motion blur does not improve player experience in racing game](https://people.csail.mit.edu/lavanya/PDF/sharanetal13_MIG.pdf) (Lavanya Sharan, Zhe Han Neo, Kenny Mitchell, Jessica K. Hodgins, 2013). A test of one popular speed effect in a shipped racer.
- [A Rational Approach To Racing Game Track Design](https://gamedeveloper.com/design/a-rational-approach-to-racing-game-track-design) (Luke McMillan, 2011). Track width, racing line, banking and how arcade tracks differ from simulation tracks.
- [Principles of Virtual Sensation](https://www.gamedeveloper.com/design/principles-of-virtual-sensation) (Steve Swink, 2006). Why speed is read from the things that pass, and how camera distance changes it.
- [Inertial Drift Interview: Twin-Stick Drifts](https://gamingbolt.com/inertial-drift-interview-twin-stick-drifts) (GamingBolt, interview with Michael O'Kane (Level 91)). A drifting racer that chose rivals who play by the player's rules.
