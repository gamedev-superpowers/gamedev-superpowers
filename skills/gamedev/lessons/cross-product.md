# Cross product

Also called: cross product, perp dot product, winding order, which side of a line, signed area, handedness, face normal, steering left or right, back-face culling, orthonormal basis.

Which side you are on, which way is up, and how big. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cross-product/

## Symptoms

- enemy turns the wrong way to face me
- homing missile flies off when the target is right behind it
- my generated mesh is invisible from the front
- normals point into the object
- camera spins or snaps when looking straight up or down
- my right vector points left
- mirrored level makes NPCs steer the wrong way
- object rolls randomly when I align it to a slope
- point-in-triangle test fails for half the triangles

## Use it when

Steering left or right, which side of a line a point is on, the sideways axis of a camera or of a turret standing on a slope, the direction a face points, the area of a triangle. If front or back is the whole question, the dot product is enough. If you need the signed angle, give atan2 the cross result first and the dot result second.

## Not when

Do not use it to test front or back, which is the dot product's job. Do not build rotations by hand from crosses when the engine's look-at function does it with an up vector.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Order of the two arrows: swapping them negates the result.
- Axis convention: y down on screen flips which sign means left.
- Handedness: the same numbers look mirrored in another engine or tool.
- Normalization: the length shrinks as the two arrows line up.
- Parallel inputs: the result is zero and gives no side or axis.
- Dead band near zero: without it steering flickers on a straight course.
- Turn rate: how quickly the chosen side brings the target onto the nose.
- Winding order: decides which face of a triangle is the front.
- Reference up: world up fails when you look straight along it.
- Mirroring: a negative scale turns the faces of a model inside out.

## Targets and checks

Place a target to the left, right, ahead and behind, and assert the turn direction for each, including exactly behind. Mirror the case and assert the sign flips. For a generated mesh, turn on back-face culling and look from the front. Point the camera straight down and check the built axes stay finite and do not jump. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the cross product for side and orientation tests. In 2D compute a.x*b.y - a.y*b.x, and put the meaning of each sign for this engine's axes in one helper with a test. For steering, turn by the sign; when the value is near zero and the dot product is negative, the target is dead behind, so pick a side and keep it until the value is clear of zero. In 3D, normalize a cross result before using it as a direction, and check its length first when the inputs can be parallel, such as forward and world up while looking straight down. Keep one winding order for generated triangles and check it against a face you can see.

- **Unity:** Vector3.Cross(a, b) follows the left hand rule. Vector3.SignedAngle(from, to, axis) or Vector2.SignedAngle for a signed turn.
- **Unreal:** UKismetMathLibrary::Cross_VectorVector and CrossProduct2D. Z is up, so read the Z of the cross of forward and the arrow to the target. With X forward and Y right, positive means the target is on the right.
- **Godot:** Vector3.cross returns the right-handed result. Vector2.cross gives the single signed number, positive when the second vector is clockwise from the first on screen.

## Traps

Swapping the order and steering away from the target. Expecting a result of length 1: it shrinks as the two arrows line up, so normalize it. Feeding it two parallel arrows, such as forward and world up while the camera looks straight down, and getting zero. Copying a side test from a y-up world onto a y-down screen. Assuming two engines use the same handedness, which is whether the third arrow follows your left hand or your right.

## In VR

When you build a right or forward axis from the headset's forward and world up, handle the player looking straight up or down, where the two are parallel and the cross is zero.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spaces & Cross Product • Math for Game Devs [Part 2]](https://www.youtube.com/watch?v=XiwEyopOMqg) (Freya Holmér, 2020, From 135:00 for the cross product). Holds the three axes up, swaps the inputs and shows the area shrinking as the arrows close together.
- [Math for Game Programmers: Interaction With 3D Geometry](https://www.youtube.com/watch?v=GpsKrAipXm8) (Stan Melax (Intel), 2013, From 10:00 for hitting a triangle, 30:00 for signed areas). Puts the cross product to work: inside or outside a triangle, and the area of any polygon.
- [PlayStation Run-Time Library Reference](https://psx.arthus.net/sdk/Psy-Q/DOCS/LIBREF46.PDF) (Sony Computer Entertainment, 1999, NormalClip). The same few subtractions as a console library call, with its own note on which sign means what.
- [Vector3.Cross](https://docs.unity3d.com/ScriptReference/Vector3.Cross.html) (Unity Technologies, 2026). A picture of the hand rule and the length of the result in two sentences.
- [Vector3](https://docs.godotengine.org/en/stable/classes/class_vector3.html) (Godot contributors, 2026, cross). States which handedness Godot's answer follows and what parallel vectors give.
