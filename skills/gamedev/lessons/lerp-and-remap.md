# Lerp and remap

Also called: lerp, linear interpolation, inverse lerp, remap, map range, clamp, color ramp, gradient, health bar color, unclamped.

Go from here to there by a share, and let one number drive another. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lerp-and-remap/

## Symptoms

- health bar turns brown in the middle
- explosion heals players outside its radius
- value overshoots past the maximum
- volume goes negative when the player walks away
- camera follow is faster on a faster computer
- gradient from blue to white turns purple
- progress bar never quite reaches the end
- enemy stats break above the level cap
- NaN when the minimum equals the maximum

## Use it when

Whenever one number should drive another: health to color, distance to volume or damage, level to strength, how long a button was held to how fast the arrow flies. For a move with a fixed start, end and duration, bend the share with an easing curve. For following a target that keeps moving, use smoothing that accounts for the frame time.

## Not when

Do not use a repeated lerp from the current value as a timer: it depends on the frame rate and may never arrive exactly. Do not hand-write a chain of color ifs when a gradient asset does the job and an artist can edit it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Input ends: where the effect starts and stops.
- Output ends: how strong it is at each end.
- Clamp: whether values past the ends keep going.
- Curve on the share: where the change is fast and where it is slow.
- Number of stops: a middle stop steers the path between two colors.
- Color space: the same two ends give different middles in RGB, HSV and Oklab.
- Time base: a fixed share per frame changes with the frame rate.
- Wrapping: angles and hues need the short way around.
- Rounding: whole-number results can stick one short of the end.
- Driving value: raw points and share of maximum behave differently when the maximum grows.

## Targets and checks

Feed the remap a value below the range, at the lower end, in the middle, at the upper end and above: expect c, c, halfway, d and d. Set both input ends equal and check for no NaN. Draw the color ramp as a strip and look at its middle. Run any per-frame smoothing at 30 and at 144 frames per second and compare the value after one second. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Map one value to another with inverse lerp, then clamp, then lerp, or with the engine's remap function. Keep the two input ends and the two output ends as named data a designer can edit. Clamp the share unless running past the ends is wanted, and guard an input range of zero width. To change the shape of the response, pass the share through a curve before the final lerp. Blend angles with the angle-aware function. For color ramps with more than two stops use the engine's gradient type, and look at the middle on screen: if it turns muddy or changes hue, add a middle stop or blend in a perceptual space such as Oklab.

- **Unity:** Mathf.Lerp and Mathf.InverseLerp clamp to 0..1; Mathf.LerpUnclamped does not. Color.Lerp clamps too. Gradient for multi-stop color ramps, with GradientMode.PerceptualBlend when the middle looks wrong.
- **Unreal:** FMath::Lerp takes the alpha as given, so clamp it yourself. FMath::GetMappedRangeValueClamped or the Map Range Clamped node does the whole remap, and FMath::GetRangePct is the inverse lerp. FLinearColor::LerpUsingHSV blends through hue.
- **Godot:** inverse_lerp and remap do not clamp their results: wrap them in clampf or clamp. lerp_angle for angles. A Gradient resource for color ramps, whose interpolation_color_space can be set to Oklab.

## Traps

Forgetting to clamp. Writing lerp(current, target, 0.1) every frame, which arrives sooner at higher frame rates. Dividing by zero when both input ends are equal. Passing the arguments in the wrong order, so the share sits where an end belongs. Blending two angles as ordinary numbers. Expecting a straight blend of two strong colors to stay bright.

## In VR

Distance ramps can drive volume and controller vibration the same way. Do not lerp the player's camera toward a target from a script.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/) (Björn Ottosson, 2020, Blending colors). Pictures of white blended into blue in several color spaces, some of which drift toward purple.
- [The Simple Yet Powerful Math We Don't Talk About](https://www.youtube.com/watch?v=NzjF1pdlK7Y) (Freya Holmér, 2020, From 8:30 for lerp, 13:30 for inverse lerp, 24:30 for remap and the health bar). Animates each of the three functions and then uses them on sound, health and damage.
- [Interpolation](https://docs.godotengine.org/en/stable/tutorials/math/interpolation.html) (Godot contributors, 2026). Moves things between two points and warns why smoothing with a fixed share depends on the frame rate.
- [Mathf.InverseLerp](https://docs.unity3d.com/ScriptReference/Mathf.InverseLerp.html) (Unity Technologies, 2026). Says plainly what comes back when the value is outside the two ends.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Diffuse warping function). A shipped game feeding a share into an artist's painted color ramp.
