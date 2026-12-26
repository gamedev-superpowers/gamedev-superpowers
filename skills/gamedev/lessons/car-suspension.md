# Springs, dampers and roll bars

Also called: suspension, spring rate, damper, shock absorber, ride frequency, damping ratio, anti-roll bar, stabilizer bar, bump stop, sag, raycast vehicle.

Drive over three bumps with good dampers, then with worn ones. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/car-suspension/

## Symptoms

- car bounces forever after a bump
- car is too stiff and jumps on small bumps
- car sinks into the ground
- suspension shakes at rest
- car rolls too much in corners
- wheels go through the road

## Use it when

Use a spring at each wheel when the ground is uneven, when the player should feel weight, or when wheels must stay on the road over bumps and curbs. A ray or a swept wheel shape down from the body, with a spring and damper along it, is the usual build and is what the engines' wheel components do. For distant traffic, place the car on the road and play a small bounce.

## Not when

Do not simulate springs for cars the player never drives or touches. Do not fix a car that jumps on small bumps with more damping before checking the frequency and the travel. Do not add downforce to hide a wheel that leaves the road over crests; real cars do that too.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Ride frequency: how soft the car feels and how far it leans
- Damping ratio: how many times it moves after a bump
- Travel and bump stop: when it hits the end with a bang
- Roll bars: lean in corners without a harder ride, and which end slides first
- Wheel shape cast instead of a ray: how it climbs curbs
- Physics rate: whether a stiff setup stays calm
- Ground mesh: a coarse or stepped collision mesh feels like bad springs

## Targets and checks

Drop the resting car from 5 cm and log body height. With the damping ratio at 0.05 count the time between peaks: it must match 1/f within 5%. With the ratio at 0.35 the second peak must be under a tenth of the first. Let the car stand for 10 s: the height must not change by more than 1 mm. Repeat at 30, 60 and 120 physics steps a second and compare the curves.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each wheel a spring and damper derived from three designer numbers: ride frequency in Hz, damping ratio and travel in meters. Compute k = m*(2*pi*f)^2 and c = 2*ratio*sqrt(k*m) from the mass each wheel carries at rest, and set the rest length so the car stands at its real ride height after sagging by g/(2*pi*f)^2. Cast a ray or sweep the wheel shape down from the mount, clamp the force at 0 and apply it at the mount. Add a bump stop at the end of the travel and a roll bar per axle from the difference in compression. Start a normal road car at 1.3 Hz and ratio 0.35. Plot body height over time in a debug view.

- **Unity:** WheelCollider.suspensionSpring takes spring in N/m, damper in N*s/m and targetPosition 0 to 1; compute them from the frequency and the sprung mass instead of guessing. suspensionDistance is the travel. Roll bars are not built in: add forces from the difference in travel, as the Edy article does.
- **Unreal:** UChaosVehicleWheel has SpringRate (default 250), SpringPreload, SuspensionMaxRaise and SuspensionMaxDrop (default 10 cm each), SuspensionDampingRatio (default 0.5) and RollbarScaling (default 0.15), read in Unreal 5.9. Read the units in the header of your engine version before you convert.
- **Godot:** VehicleWheel3D.suspension_stiffness defaults to 5.88, which is very soft; the docs suggest under 50 for off-road, 50 to 100 for a race car and about 200 for Formula 1. damping_compression and damping_relaxation set the two directions, and suspension_travel is in meters. The docs warn that the node has known issues and is not meant for realistic physics.

## Traps

Raising the stiffness until the car stops touching the ground, when the travel was too short. Forgetting the sag: at 1.3 Hz a car sinks almost 15 cm, so the rest length has to include it. Letting the force go negative, which glues the car to the road over a crest. Adding damping until the bounce is gone; then a sharp bump goes straight into the body, because a damper pushes back harder the faster it moves. Stopping body roll with stiff springs, which ruins the ride, when a roll bar does it and leaves bumps soft. Running a stiff setup at 50 or 60 steps a second without checking that it settles.

## In VR

Filter the seat, not the world: let the cabin move on its springs and keep the camera on a smoothed anchor, because shaking the view up and down is uncomfortable in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Springs & Dampers, Part One](http://downloads.optimumg.com/Technical_Papers/Springs&Dampers_Tech_Tip_1.pdf) (Matt Giaraffa (OptimumG)). Two pages on choosing springs by frequency, with the ranges for passenger cars, race cars and cars with downforce, and the formula with a worked example.
- [The stabilizer bars: creating physically realistic, stable vehicles](https://www.edy.es/dev/2011/10/the-stabilizer-bars-creating-physically-realistic-stable-vehicles/) (Edy (Vehicle Physics), 2011). Roll bars in a few lines of code, with the reason a game car falls over without them.
- [PhysX 5.4.1: Vehicles](https://nvidia-omniverse.github.io/PhysX/physx/5.4.1/docs/Vehicles.html) (NVIDIA, 2024). How a production vehicle library splits a car into parts, and how it runs small steps for the stiff ones.
- [Godot: VehicleWheel3D](https://docs.godotengine.org/en/stable/classes/class_vehiclewheel3d.html) (Godot Engine). The values one engine exposes, with suggested ranges and an honest note on their limits.

Shipped games:

- **Just Cause 4**: Keep slip-based tires but set grip far above real, clamp friction so it can never push a wheel backwards, and draw the grip curves by hand. Drift assist sits on top. [Vehicle Physics and Tire Dynamics in Just Cause 4](https://www.youtube.com/watch?v=0jsENVOmkxc)
