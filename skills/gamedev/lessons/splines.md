# Splines: Bezier, Catmull-Rom and arc length

Also called: Bezier curve, cubic Bezier, Hermite spline, Catmull-Rom, centripetal Catmull-Rom, B-spline, NURBS, arc length parameterization, constant speed along a curve, rotation minimizing frame, parallel transport frame, Frenet frame, SplineComponent, Path3D, SplineContainer.

Smooth curves through points, walked at constant speed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/splines/

## Symptoms

- the car speeds up and slows down along my path
- my camera path has kinks or loops at some points
- the road mesh twists or flips along the curve
- i need a road, river or rail that designers can edit
- the curve overshoots between control points

## Use it when

Use splines for anything that follows a smooth path: roads, rails, rivers, cables and pipes, camera dollies, patrol routes, fences and props placed along a line, and designer-editable paths in general. Do not use them for a physics trajectory (integrate it), for a route a pathfinder gives you (smooth the polyline afterwards if you must), or for a path that must stay inside a corridor: Catmull-Rom can overshoot, so use Bezier with explicit, clamped handles there. Lane edges are not splines of the center line either: an offset of a Bezier is not a Bezier, and an inner offset self-intersects when the curve's radius is smaller than the offset, so sample and polyline the edges.

## Not when

Do not reach for splines for a straight corridor, a grid-aligned path or a pathfinder route; a polyline is simpler and exact. Do not use Catmull-Rom for a path that must not overshoot. Do not use Frenet frames for orientation. If you only need an easing curve for a value, use cubic Bezier easing and skip the arc-length table, because a 1D curve has no speed problem.

## Targets and checks

Walk the spline in 1 m steps for 1000 steps and print the straight-line distance between consecutive samples: the maximum error from 1 m must be under 1 percent on a track with bends wider than about 3 m (in tighter bends the straight line is shorter than the curve); compare with stepping t evenly, which should show a clearly larger spread. Check every joint: position difference under 1e-4 and tangent angle difference under 0.5 degrees. On a 3D test curve with an inflection, print the twist of the normal between consecutive frames: it must stay under 0.5 degrees per step with the rotation-minimizing frame, while the Frenet frame jumps. Feed Catmull-Rom points spaced 1 m and 10 m apart: the centripetal version must have no self-intersection and a bounded overshoot, the uniform one will not. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement a Bezier segment (p0, h0, h1, p1) with eval(t) and tangent(t). Build splines from knots with Bezier handles, or from Catmull-Rom points converted to handles with centripetal knots (knot gap = |P(i+1) - P(i)|^0.5). Per segment build a 32-sample arc-length table of cumulative lengths, and distanceToT(s) with a binary search plus a linear lerp. Carry a rotation-minimizing frame along the table samples with the double-reflection step, starting from up = (0,1,0) made perpendicular to the first tangent (pick another axis if the track starts vertically). Extrude a road: every 1 m along the curve place the cross-section in that frame, with the road UV v = distance / width. Add a closed-loop flag; on a loop, measure the twist left between the last frame and the first and spread it over the length, or the road jumps at the seam. Debug view: ticks every 1 m, the frames, and a curvature comb.

- **Unity:** Add the Splines package (com.unity.splines, Unity 2022.3 and later). A SplineContainer holds Bezier splines whose knots have a TangentMode: AutoSmooth (tangents from the neighbor knots, close to Catmull-Rom), Linear, Mirrored, Continuous or Broken. Evaluate(spline index, t, out position, tangent, up) uses normalized t; use the PathIndexUnit.Distance conversion (ConvertIndexUnit) or SplineAnimate with its Speed method for constant speed. CalculateLength gives the length. Spline Extrude builds Circle, Square or Road meshes from a spline. Only Bezier is provided (EvaluateNurbs is a utility).
- **Unreal:** USplineComponent: point types such as Curve, Linear, Constant, Curve Clamped and Curve Custom Tangent; query by distance with GetLocationAtDistanceAlongSpline, GetRotationAtDistanceAlongSpline, GetTransformAtDistanceAlongSpline and GetUpVectorAtDistanceAlongSpline, and GetSplineLength; ReparamStepsPerSegment sets the arc-length table resolution. Pass bUseConstantVelocity when sampling by time so the speed is steady. USplineMeshComponent bends a mesh between two points and tangents (ForwardAxis, SplineUpDir) for roads and rails; Landscape Splines carve the terrain and place meshes along roads. Roll comes from the control point rotation.
- **Godot:** Path3D holds a Curve3D (Bezier points with in and out handles and tilt). The curve is baked at bake_interval (default 0.2 m): sample_baked(offset) and sample_baked_with_rotation(offset, cubic, apply_tilt) take the offset as a distance along the curve, so a PathFollow3D's progress (meters) moves at constant speed. Set rotation_mode to ROTATION_ORIENTED, which uses the up vectors baked when Curve3D.up_vector_enabled is on; tilt_enabled adds the per-point tilt as roll. Use loop for closed paths. For roads, extrude a polygon along the path with CSGPolygon3D in Path mode or write the sweep yourself.

## Traps

Stepping t at a constant rate, so the speed changes with the spacing of the control points; walk by distance through an arc-length table. Using uniform Catmull-Rom on unevenly spaced points, which overshoots and makes loops and cusps; use the centripetal parameterization. Orienting a road, camera or train with the Frenet frame, which flips at inflections and is undefined on straights; use a rotation-minimizing frame and a separate roll. Joining Bezier segments with only C0 continuity, so velocity jumps at the joint; make handles collinear (G1) and, for cameras and rails, also match speed (C1) and curvature (G2) to avoid lateral jerks. Spacing extrusion rings by t instead of by distance, which stretches UVs and triangles; space by distance and add rings where curvature is high. Rebuilding the arc-length table every frame instead of when a point changes.

## Variants

Kinds of curve piece, from the simplest to the smoothest.

- **Linear (polyline)** (classic): Straight segments between knots. Cost: Lowest.. Good: Exact, trivial arc length, no overshoot.. Watch out: Corners: velocity jumps at every knot (only C0)..
- **Cubic Bezier** (1960s): Two endpoints and two handles; the curve starts toward one handle and arrives from the other. Cost: A few multiplies per sample; arc length needs a table or numeric integration.. Good: Visible, direct control; joins are G1 when handles are collinear; no overshoot beyond the hull.. Watch out: Does not pass through its handles; C2 across a spline loses local control..
- **Hermite** (classic): Endpoints plus tangent (velocity) vectors; the same curves as Bezier with a different description. Cost: Same as Bezier.. Good: Natural for animation curves where you set speed directly.. Watch out: Tangent magnitudes are easy to get wrong..
- **Catmull-Rom (uniform or cardinal)** (1974): Passes through every point; tangents come from neighboring points. Cost: Same as Bezier after conversion.. Good: Only points to author; good for camera and rail paths.. Watch out: With unevenly spaced points it overshoots and can make loops and cusps..
- **Centripetal Catmull-Rom** (2009): Catmull-Rom with knot spacing equal to the square root of the distance between points. Cost: A square root per segment.. Good: No cusps or self-intersections inside a segment, little overshoot.. Watch out: Still C1 only, and can still bulge where points are very uneven..
- **Uniform cubic B-spline** (classic): Smooth basis functions that give C2 continuity; the curve does not pass through its control points. Cost: Similar to Bezier.. Good: Smoother than Bezier and Catmull-Rom; strong local control.. Watch out: Control points are not on the curve, which is harder for designers..

## In VR

A camera or platform riding a spline is a comfort risk. Keep the speed profile smooth (ease the distance, not t), match curvature (G2) so lateral acceleration does not jump, and never roll or turn the headset view with the rail; bank only the vehicle and give the player a fixed reference such as a cockpit.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Continuity of Splines](https://www.youtube.com/watch?v=jvPPXbo87ds) (Freya Holmér, 2022). A 74-minute illustrated course: Bezier curves and splines, parametric C0 to C3 and geometric G1 and G2 continuity, curvature combs, cusps, Hermite, Cardinal and Catmull-Rom, B-splines and where each is used.
- [A Primer on Bézier Curves](https://pomax.github.io/bezierinfo/) (Mike 'Pomax' Kamermans, 2011). The free reference with interactive figures: evaluation, flattening, arc length with Legendre-Gauss quadrature, Frenet versus rotation-minimizing frames with code, and Catmull-Rom to Bezier conversion.
- [On the Parameterization of Catmull-Rom Curves](http://www.cemyuksel.com/research/catmullrom_param/catmullrom.pdf) (Cem Yuksel, Scott Schaefer, John Keyser, 2009). Proves that centripetal parameterization is the only choice in the uniform-to-chordal family that guarantees no cusps and no self-intersections inside a segment.
- [Computation of rotation minimizing frames](https://doi.org/10.1145/1330511.1330513) (Wenping Wang, Bert Jüttler, Dayue Zheng, Yang Liu, 2008). The double reflection method for rotation-minimizing frames: a short, accurate step from one frame to the next, better than the projection and rotation methods it replaces.
- [Mathfs](https://github.com/FreyaHolmer/Mathfs) (Freya Holmér, 2020). A C# math library that implements the curves from the video (Bezier, Hermite, Catmull-Rom, B-spline, NURBS) in clean, readable code, handy as a reference to test your own against.
- [About Splines (com.unity.splines)](https://docs.unity3d.com/Packages/com.unity.splines@2.8/manual/index.html) (Unity Technologies, 2026). Unity's Splines package: Bezier knots with tangent modes, SplineContainer evaluation and length, SplineAnimate, Spline Extrude (Circle, Square, Road) and samples for roads and prefab placement.
- [USplineComponent](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/Components/USplineComponent?application_version=5.5) (Epic Games, 2026). Spline queries by distance (location, rotation, transform and up vector at distance along the spline), the length, closed loops, and the reparameterization table steps per segment.
- [Landscape Splines in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-splines-in-unreal-engine) (Epic Games, 2026). Roads and paths that carve the landscape and place meshes along the curve, with tangent editing and auto-rotating control points.
- [Curve3D](https://docs.godotengine.org/en/stable/classes/class_curve3d.html) (Godot Engine contributors, 2026). Bezier points with in and out handles and tilt, baking at bake_interval, sampling by distance (sample_baked, sample_baked_with_rotation), baked up vectors; pair it with PathFollow3D.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 17 Curves and Curved Surfaces). The rendering-side view: Bezier, B-spline and subdivision basics, evaluation cost and how the same math is used for surfaces.

Shipped games:

- **Far Cry 5**: Vegetation is generated from the terrain: each species gets a viability score from data such as altitude and water flow, and a priority radius decides who keeps a spot. Artists draw splines for rivers, roads, fences and power lines, and the tools build along them and clear trees out of the way. A nightly build regenerates the world, giving the same result for the same inputs. [Procedural World Generation of Far Cry 5](https://www.youtube.com/watch?v=JBp8zvLVsgg)
- **Minecraft**: Read several slow noise fields per position, turn them into terrain shape through editable spline points, and let 3D noise add overhangs and caves on top. [Reinventing Minecraft world generation](https://www.youtube.com/watch?v=ob3VwY4JyzE)
- **Rayman Legends**: Give designers editable geometry that already wears the final art and updates while the game runs, and let artists work in a separate layer of the same level. [Rayman Legends: The Design Process Within the UbiArt Framework](https://www.youtube.com/watch?v=WFu1utKAZ18)
- **Thumper**: They built one smooth bending track with a vertex shader, made turns something you lean into with a held button, and tuned post-processing to lead the eye to the next cue. [Seven Years in Alpha: The Thumper Postmortem](https://www.youtube.com/watch?v=ckm8_SEIXQM)
