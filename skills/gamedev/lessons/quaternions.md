# Quaternions

Also called: slerp, gimbal lock, Euler angles, rotation interpolation, FQuat, FRotator, LookRotation, eulerAngles, rotation representation, axis-angle, nlerp, shortest rotation path.

Rotation without the strange detours. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/quaternions/

## Symptoms

- rotation flips or spins the long way when interpolating
- gimbal lock at ±90° pitch
- accumulated rotations drift and skew

## Use it when

Use them for anything that turns freely: ships, cameras, bones, thrown objects, network updates. Plain angles are fine when there is only one, such as a top-down character or a door, and for a first-person camera that keeps yaw and pitch as two numbers.

## Not when

Don't convert a project to quaternions just because they are the textbook answer. A top-down or side-scrolling character, a door or a turret that turns around one axis is simpler and easier to tune as a single angle. A first-person camera should keep yaw and pitch as two clamped numbers and build the rotation from them each frame. Unity, Unreal and Godot already store orientation as quaternions, so only code that reads and rewrites Euler angles every frame needs to change. Don't write your own quaternion class.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Sign of the pair: a negative dot product sends the blend the long way round.
- Euler round trip: reading angles, adding and writing them back flips near straight up.
- Multiplication order: the same turn around the world axis or around the object's own.
- Normalization: a length that drifts from 1 scales and skews the result.
- Parent scale: a non-uniform scale above a rotated child skews it with a perfect quaternion.
- Keys: a turn of more than 180 degrees needs keys in between.
- Smoothing per frame: a fixed blend factor turns faster at a higher frame rate.

## Targets and checks

After 10,000 small incremental updates, assert the quaternion length is 1 within 1e-5. Slerp between poses 170° and 190° apart, and between q and -q (the same orientation), sampling 10 steps: the total angle travelled must be 180° or less, and the angle between consecutive samples must stay within 1% of equal. Run a gimbal test with pitch at exactly 90° while yaw sweeps; the orientation must change smoothly with no flip or jump in the forward vector. Check multiplication order with a known case, such as yaw 90° then pitch 90°, and compare the resulting forward vector to the expected one. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store orientation as a unit quaternion. Combine turns by multiplying, in the order your engine documents. Blend with slerp, and flip the sign of one side when the dot product is negative, or the object turns the long way round. To turn smoothly toward a target, slerp by 1 - exp(-6 * dt) per frame and tune the 6. Normalize after every update that multiplies onto the last result. Show angles to people and convert on the way in and out.

- **Unity:** Quaternion.Slerp/Lerp already take the short path. Quaternion.Angle, Quaternion.LookRotation. Avoid feeding back transform.eulerAngles each frame.
- **Unreal:** FQuat (math) vs FRotator (Euler, editor-facing). FQuat::Slerp, FQuat::FindBetweenNormals. Combine with `A * B` (applies B first).
- **Godot:** Quaternion.slerp() takes the short way, slerpni() does not. Normalize both inputs. Basis.get_rotation_quaternion(). Node3D.quaternion property.

## Traps

Reading one of the four numbers as if it were an angle. Multiplying in the wrong order, so the ship turns around the world's axis and not its own. Converting to angles, adding a few degrees and converting back every frame. Storing a turn of more than half a circle, when a quaternion only knows the final pose. Keep the speed or the number of turns separately.

## In VR

Every tracked pose (HMD, controllers) is a quaternion. Smooth or predict poses in quaternion space and never round-trip through Euler angles: the head goes past ±90° pitch more often than you would expect.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Visualizing quaternions (interactive explorable)](https://eater.net/quaternions) (Ben Eater, Grant Sanderson (3Blue1Brown), 2018). The quickest way to get an intuition for what a unit quaternion is and why multiplication composes rotations.
- [Animating Rotation with Quaternion Curves](https://doi.org/10.1145/325165.325242) (Ken Shoemake, 1985). Introduced quaternions to computer graphics and defined slerp.
- [Quaternions, Interpolation and Animation (DIKU-TR-98/5)](https://web.mit.edu/2.998/www/QuaternionReport1.pdf) (Erik B. Dam, Martin Koch, Martin Lillholm, 1998). Thorough free treatment of slerp, squad and the double-cover (q and -q) issue behind 'take the short way'.
- [Understanding Slerp, Then Not Using It](http://number-none.com/product/Understanding%20Slerp,%20Then%20Not%20Using%20It/) (Jonathan Blow, 2004). When normalized lerp (nlerp) is the better, cheaper choice, which it often is in animation blending.
- [Mathematics for 3D Game Programming and Computer Graphics, 3rd ed.](https://mathfor3dgameprogramming.com/) (Eric Lengyel, 2011, Ch. 4 Transforms — §4.6 Quaternions). Derivations of conversion to/from matrices and Euler angles.
- [Foundations of Game Engine Development, Volume 1: Mathematics](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2016, §2.7 Quaternions). Quaternions derived and used for rotation, with conversion to and from matrices.
