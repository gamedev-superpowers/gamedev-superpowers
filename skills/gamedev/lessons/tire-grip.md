# Tire grip and slides

Also called: slip angle, slip ratio, tire curve, Pacejka, magic formula, friction circle, understeer, oversteer, drift, handbrake turn, grip, WheelFrictionCurve, cornering stiffness.

Slide a car wide, catch it, then try a tire that never lets go. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tire-grip/

## Symptoms

- car feels glued to the road
- car slides like on ice
- drifting feels fake
- car spins out with no warning
- car shakes when it is parked
- car handling feels vague
- car creeps down a slope with the brake on

## Use it when

Use a curve with a peak when driving is the game, or when players should be able to slide and save it. For an arcade racer, keep the peak but make the fall small and add help with the steering. For traffic, delivery missions or a car the player uses for two minutes, limit the sideways speed directly and spend the time elsewhere.

## Not when

Do not reach for a measured tire formula because it sounds realistic: the Just Cause 4 team presented a simpler model with fewer parameters made for game handling. Do not tune the curve while the load, the center of mass or the gearing is wrong. Do not write a tire model for AI traffic.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Shape of the curve: how clear the limit is and how fast grip goes past it
- Front against rear grip: runs wide or swings out
- Load on each wheel: set by weight transfer, springs and roll bars
- Engine torque and gearing: what breaks the driven wheels loose
- Surface grip: dry, wet, gravel
- Steering speed, limit and counter-steer help: whether a player on a gamepad can catch a slide
- Physics rate and low-speed handling: shaking and creeping
- Camera, sound and smoke: whether the player notices the limit coming

## Shipping bar

What a shipped version does that a first working version leaves out: Side force rises to a rounded peak and then falls, cornering stiffness per unit of load goes down as load goes up, and grip changes with speed. The team plots measured force against slip, load and speed for each tire and compares it with real tire data.

Signs of the first-try version, to look for in a render or a run:
- The car holds the same whatever the player does with the brake
- It drifts a little in every corner and never lets go
- The parked car shakes or creeps
- Skid marks appear on a timer or with a button and not with slip

From [A look at tire development in BeamNG (Part 2)](https://www.beamng.com/game/news/blog/a-look-at-tire-development-in-beamng-part-2/).

## Targets and checks

Test each wheel alone: sweep the slip from 0 to 3 at fixed load and plot force; it must peak at 1 and be lower at 3. Double the load: the peak must double. Brake fully while turning: the total force must never pass grip*load. Brake from 100 km/h at grip 1.0: about 39 m plus the time the brakes take. Park on a 10% slope for 30 s: the car must not creep more than 1 cm. Drive a 22 m circle and raise the speed: a front-heavy setup must run wide and a loose rear must swing out.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement one tire function per wheel that takes longitudinal slip ratio, slip angle, load and surface grip, and returns two forces. Normalize each slip by its peak (start with 0.10 and 8 degrees), take the length of the pair, look it up on a curve that rises to 1 at slip 1 and falls to about 0.85 at slip 3, multiply by grip*load, and split the result back along the pair. Integrate wheel spin from engine torque, brake torque and the tire's reaction, and solve that part implicitly or in substeps. Floor the speed in the slip divisions near 1.5 m/s and hold the car with a brake constraint below walking speed. Set grip near 1.0 on dry road and 0.7 on wet. Expose front and rear grip apart. Draw the curve with a live dot per axle, skid marks and smoke driven by slip past the peak.

- **Unity:** WheelCollider.forwardFriction and sidewaysFriction are WheelFrictionCurve values: extremumSlip and extremumValue set the peak, asymptoteSlip and asymptoteValue the level after it, stiffness scales the whole curve. Change stiffness per surface from the hit collider, because the ground's physics material has no effect on wheels. For one shared budget, write the tire yourself with WheelHit.force as load.
- **Unreal:** In Unreal 5.9 the default Chaos wheel has no peak: side force is slip angle times CorneringStiffness until it meets FrictionForceMultiplier (default 2.0) times load. Fill LateralSlipGraph to get a peak and lower SideSlipModifier from 1.0 to lose grip in a slide. The graph is a force in its own units and does not grow with load, so tune it per car. Bring FrictionForceMultiplier down toward 1.0 for a road car.
- **Godot:** VehicleWheel3D.wheel_friction_slip defaults to 10.5, which is far too much; the docs say to start at 1.0. It is one number with no peak. For slides worth playing, use a RigidBody3D with a ray per wheel and your own tire function in _integrate_forces.

## Traps

Using a flat limit with no fall after the peak, then adding fake drift on top because the car feels dull. Setting grip to 3 or 4 so the car stays on the road: street tires are near 1.0 and race tires reach about 1.5. Working out braking and cornering apart, so a car can brake fully and turn fully at once. Leaving out the load, so a wheel in the air still steers. Dividing by a speed near zero, which makes a parked car shake or creep. Blaming the tires when the back end is loose because the engine has too much torque in first gear.

## Variants

Ways to turn slip into force, from the simplest. Start with the first one that gives the handling your game needs.

- **Cut the sideways speed** (arcade games): Remove most of the sideways velocity each step and keep a share for drifting. Cost: one line. Good: Always under control; one number sets how much it drifts.. Watch out: No limit to feel, and it ignores load..
- **Straight line with a limit** (Chaos Vehicles by default): Force grows with the slip angle until it meets grip times load. Cost: a few operations per wheel. Good: Few numbers; stable.. Watch out: No peak and no fall, so there is no clear moment when the car lets go..
- **Curve through a peak and an end value** (Unity's WheelCollider): Two points, the peak and the level it settles at, joined by a smooth curve. Cost: a few operations per wheel. Good: A designer can draw it, and it does let go.. Watch out: Unity has one curve forward and one sideways..
- **Magic Formula (Pacejka)** (simulators): A formula with many coefficients, fitted to tires measured on a machine. Cost: a few dozen operations per wheel. Good: Close to real tires if you have the data.. Watch out: Data is hard to get and the coefficients mean little to a designer..
- **Simulated tire** (BeamNG): Build the tire from masses and springs and let the slip curve come out of it. Cost: far more work per wheel, at a high step rate. Good: Braking and cornering mix by themselves.. Watch out: You tune a structure and measure what it does..

## In VR

Slides turn the view without the player's head turning. Offer a camera that follows the car's direction of travel, and a vignette during fast rotation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Car Physics for Games](https://asawicki.info/Mirror/Car%20Physics%20for%20Games/Car%20Physics%20for%20Games.html) (Marco Monster, 2003). The most used starting point for game cars: slip ratio, slip angle, the force curves, and how load limits them, with formulas you can type in.
- [A look at tire development in BeamNG (Part 2)](https://www.beamng.com/game/news/blog/a-look-at-tire-development-in-beamng-part-2/) (BeamNG, 2015). What the lack of a peak did to a real game, in its developers' words, with plots of the old tire, the new one and measured data.
- [Vehicle Physics and Tire Dynamics in 'Just Cause 4'](https://gdcvault.com/play/1026468/Vehicle-Physics-and-Tire-Dynamics) (Hamish Young (Avalanche Studios), 2019). Argues that the usual tire formula suits neither arcade nor simulation-style handling, and shows a simpler one. The public page has only the summary.
- [Unity 6 manual: Wheel collider friction](https://docs.unity.com/en-us/engine/6000.0/manual/physics-section/physics-overview/collision-section/collider-shapes/wheel-colliders/friction) (Unity). The two points of Unity's curve explained with a picture, and why force drops once a wheel slides.
- [PhysX 5.4.1: Vehicles](https://nvidia-omniverse.github.io/PhysX/physx/5.4.1/docs/Vehicles.html) (NVIDIA, 2024). Why tire models shake near a standstill, and the two usual cures: small steps or a special low-speed state.
- [Godot: VehicleWheel3D](https://docs.godotengine.org/en/stable/classes/class_vehiclewheel3d.html) (Godot Engine). Shows a default friction ten times higher than the value its own docs tell you to start from.

Shipped games:

- **Just Cause 4**: Keep slip-based tires but set grip far above real, clamp friction so it can never push a wheel backwards, and draw the grip curves by hand. Drift assist sits on top. [Vehicle Physics and Tire Dynamics in Just Cause 4](https://www.youtube.com/watch?v=0jsENVOmkxc)
