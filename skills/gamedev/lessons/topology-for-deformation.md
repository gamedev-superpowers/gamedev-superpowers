# Topology for deformation

Also called: edge loops, topology, deformation, linear blend skinning, candy-wrapper artifact, range of motion.

Put the edge loops where the mesh bends. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/topology-for-deformation/

## Symptoms

- elbow pinches when bent
- knee collapses
- wrist twists like a candy wrapper
- shoulder loses volume

## Use it when

For every skinned mesh: characters, creatures, cloth parts, hoses and anything that bends with bones. Check it before UVs and texturing, because fixing topology later breaks both.

## Not when

Do not spend loops on rigid parts (armor plates, robot limbs with separate meshes per bone), which should be rigidly bound instead of skinned.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Loops around the joint: how round the bend looks and how far the thin part spreads.
- Helper bone at half the angle: keeps the middle ring at full size.
- Twist bones: spread a twist along the forearm and upper arm.
- Weights: smooth steps avoid creases, but cannot cure the shrinking.
- Joint position: a pivot too close to the inside or outside of the arm makes the bend look wrong at any density.
- Corrective shapes: repair a certain pose, such as a raised shoulder or a flexed biceps.
- Dual-quaternion skinning: keeps volume without extra bones, but can bulge at bends.

## Targets and checks

Run a range-of-motion clip and, at each extreme pose, measure the thinnest cross-section of each joint against its rest size; flag any below 60%. A ring weighted half and half between two bones measures cos(bend / 2), 50% at 120 degrees, so a value like that points to a missing helper bone and not to missing loops. Review the same poses in the target engine, because DCC preview skinning can differ from the runtime's bone limit. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model hinges (elbow, knee, finger joints) with at least three edge loops: one on the joint and one on each side. Let loops follow the stretch direction at ball joints (shoulder, hip) and keep vertex density low where nothing bends. For hinges that bend past about 60 degrees, add a helper bone at the joint that takes half of the child's rotation, weight the middle loop to it, and blend the side loops from helper to limb bone. Spread wrist and upper-arm twist over two or three twist bones. Test at the extremes (elbow 140 degrees, knee 150 degrees, shoulder raised and twisted); fix what is left with corrective shapes or dual-quaternion skinning, not with more loops.

- **Unity:** Import with Skin Weights set to 4 bones (or Unlimited if the platform allows) and test the range of motion in the Animation preview; make twist and helper bones in the rig. The Animation Rigging package can drive them: Twist Correction for wrists, Multi-Rotation Constraint with two equal sources for a half-angle elbow.
- **Unreal:** Check deformation with a range-of-motion animation in the Skeletal Mesh editor; drive helper bones and corrective shapes in a post-process Animation Blueprint, with Pose Driver or the Twist Corrective node (it turns a twist into a curve value).
- **Godot:** Preview bends with an AnimationPlayer on the Skeleton3D; Godot uses linear blend skinning, so add helper and twist bones. Drive them with CopyTransformModifier3D (rotation only, amount 0.5) and BoneTwistDisperser3D, and use blend shapes for extreme poses.

## Traps

One loop exactly on the joint, so the whole limb tapers toward it. Adding loop after loop while the middle one still follows both bones half and half: it stays as thin as before. Dense, even loops over the whole limb, which cost triangles and still pinch if weights jump. Weights that switch from one bone to the next across a single edge. Fixing a twist collapse with more loops when it needs a twist bone.

## In VR

Players look closely at their own hands and forearms in VR; spend loops on wrists and fingers, and test the poses hand tracking produces, which go beyond typical animation ranges.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Skinning: Real-time Shape Deformation](https://skinning.org/) (Alec Jacobson, Zhigang Deng, Ladislav Kavan, JP Lewis, 2014). Free course notes with pictures of the collapsing joint, why weights cannot fix it, and what can.
- [Pose Space Deformation: A Unified Approach to Shape Interpolation and Skeleton-Driven Deformation](https://doi.org/10.1145/344779.344862) (J.P. Lewis, Matt Cordner, Nickson Fong, 2000). Shows the collapse and candy-wrapper artifacts of linear blend skinning and corrective shapes that fix them.
- [Skinning with Dual Quaternions](https://users.cs.utah.edu/~ladislav/kavan07skinning/kavan07skinning.html) (Ladislav Kavan, Steven Collins, Jiří Žára, Carol O'Sullivan, 2007). A skinning method that keeps volume at twisting joints.
- [Skinning](https://docs.blender.org/manual/en/latest/animation/armatures/skinning/index.html) (Blender, manual). Armature deformation, weights and the preserve-volume (dual quaternion) option.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Section 4.4, Vertex Blending). How engines skin vertices and why joints collapse.
- [Character Art Tips from Igor Golovkov](https://80.lv/articles/001agt-004adk-character-art-tips-from-igor-golovkov/) (80 Level, article). A character artist's own rule for the number of edge loops at elbows and knees.
