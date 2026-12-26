# Weight transfer

Also called: weight transfer, load transfer, center of mass, nose dive, squat, body roll, wheelbase, axle load.

Brake hard and watch the back wheels go light. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/car-weight-transfer/

## Symptoms

- my car feels like a sliding box
- the car has no weight
- car rolls over in every corner
- car does not lean or dive when braking
- car flips when turning

## Use it when

Use it when a car feels like a sliding box: no nose dive, no lean, and the same grip whatever the player does. It is the cheapest step from a box to a car, because it needs one formula and two angles. Skip it for a top-down racer where the camera never shows the lean and grip is a fixed number; there a drawn lean on the sprite is enough.

## Not when

Do not add a full spring model only to get nose dive in a game where cars are scenery. Tilt the mesh from the smoothed acceleration. Do not tune grip to stop a car rolling over before checking the center of mass.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Height of the center of mass: how much weight moves and when the car rolls over
- Wheelbase and track: a longer or wider car moves less weight
- Spring stiffness: how far the body leans and how fast the weight arrives
- Roll bars: which end takes the sideways transfer
- Tire grip: how hard the car can brake or turn, which sets the acceleration in the formula
- Camera: whether the player sees the lean at all

## Shipping bar

What a shipped version does that a first working version leaves out: Rocket League applies tire friction forces at the height of the center of mass, so turning makes no roll torque and a car can turn as hard as the player asks without flipping. The lean that real weight transfer would show is faked in the animation, where it can be as loose as wanted without changing how the car drives.

Signs of the first-try version, to look for in a render or a run:
- The car rolls over or lifts two wheels on a sharp turn at speed
- Flips are prevented by cutting steering or grip until the car feels dull
- Making the body lean more changes the handling
- The car turns flat and rigid with no visible lean after the torque was removed

From [It IS Rocket Science! The Physics of 'Rocket League' Detailed](https://www.gdcvault.com/play/1024972/It-IS-Rocket-Science-The).

## Targets and checks

Drive in a straight line and brake at a known deceleration a. The front load must rise by (h/L)*m*a within 5% once the springs settle, and the four loads must add up to m*g at all times on a flat road. Hold a steady turn and check the same across the track. Set the height to 0: the loads must stop moving.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Compute the load on every wheel each physics step and feed it to the tire model as its force limit. With a spring per wheel, read the load from the spring and damper force. Without springs, use front = W*(toRear/L) - (h/L)*m*a and rear = W*(toFront/L) + (h/L)*m*a, and the same across the track with the lateral acceleration, taking the acceleration from the previous step and smoothing it over about 0.1 s. Clamp every load at 0. Set the center of mass by hand from the real car's data. Pitch and roll the body mesh from the same loads. Draw a debug circle under each wheel sized by its load and print the front share.

- **Unity:** Set Rigidbody.centerOfMass in local space on Awake; the default is worked out from the colliders and is usually too high. WheelCollider carries the load through its own spring: read WheelHit.force from GetGroundHit for each wheel to draw it.
- **Unreal:** On the ChaosWheeledVehicleMovementComponent, turn on the center of mass override and set it from the real car. Each wheel's DebugNormalizedTireLoad shows its share of the load. If you compute load yourself, do it in the async physics callback, not in Tick.
- **Godot:** On VehicleBody3D set center_of_mass_mode to Custom and lower center_of_mass. VehicleWheel3D.wheel_roll_influence scales how much a wheel's side force rolls the body; it hides a high center of mass instead of fixing it, so set the center first.

## Traps

Leaning the body mesh without changing the load on the tires, so the car looks heavy and drives like a box. Using this step's acceleration to set this step's load, which feeds back and shakes; take the value from the last step or carry it through the springs. Putting the center of mass where the engine places it by default, in the middle of the collision box, which is far too high for a car and makes it roll over. Then lowering it below the road to stop the rolling, which makes the car lean into the turn like a motorbike.

## In VR

In a cockpit view, keep the horizon still and let the car body move around the head. Do not copy pitch and roll to the camera: motion the player's inner ear does not feel is a common cause of sickness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Car Physics for Games](https://asawicki.info/Mirror/Car%20Physics%20for%20Games/Car%20Physics%20for%20Games.html) (Marco Monster, 2003). The section on weight transfer has the two formulas in this lesson with a drawing, and the next one shows how the result limits what each tire can do.
- [The stabilizer bars: creating physically realistic, stable vehicles](https://www.edy.es/dev/2011/10/the-stabilizer-bars-creating-physically-realistic-stable-vehicles/) (Edy (Vehicle Physics), 2011). Why a car built from default parts rolls over in the first corner, and what a real car has that prevents it.
- [It IS Rocket Science! The Physics of 'Rocket League' Detailed](https://www.gdcvault.com/play/1024972/It-IS-Rocket-Science-The) (Jared Cone (Psyonix), 2018). A game that chose arcade handling on purpose, explained by the people who built it. The public page has only the summary.
- [Springs & Dampers, Part One](http://downloads.optimumg.com/Technical_Papers/Springs&Dampers_Tech_Tip_1.pdf) (Matt Giaraffa (OptimumG)). How the springs that carry this weight are chosen on a real race car.

Shipped games:

- **Just Cause 4**: Keep slip-based tires but set grip far above real, clamp friction so it can never push a wheel backwards, and draw the grip curves by hand. Drift assist sits on top. [Vehicle Physics and Tire Dynamics in Just Cause 4](https://www.youtube.com/watch?v=0jsENVOmkxc)
