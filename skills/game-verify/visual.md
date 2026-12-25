# Visual checks

**Contents:** Check a frame you rendered · Measurements · Common flaws · Compare with a reference · What your own eye is worth · Before and after, with a tolerance · Golden images · Debug views: see the thing the fix is about · Z-fighting and flicker: diff consecutive frames of a still camera · Color banding on a gradient · Sources

Two different questions need two different checks. "Did my change do what I meant and nothing else?" is a comparison of two pictures, and a script answers it well. "Does this frame look right?" needs somebody to look, and you are a poor judge of your own frame, so look in a fixed order, at a size where flaws are visible, with measurements and a reference beside you.

**Contents:** Check a frame you rendered · Measurements · Common flaws · Compare with a reference · What your own eye is worth · Before and after, with a tolerance · Golden images · Debug views · Z-fighting and flicker · Color banding · Sources

How to get the pictures: [Godot](engines/godot.md), [Unity](engines/unity.md), [Unreal](engines/unreal.md), [web](engines/web.md). Take the pictures outside the project, or delete them when you finish.

The scripts are in this skill's `scripts/` folder and run from any folder. Run one with the path to that folder in front, `python` or `python3`, whichever the machine has. They need `pillow` and `numpy`, and say how to install them when one is missing. Pictures they make go to a temporary folder, whose path they print, or to `--out FOLDER`.

| Script | What it answers |
| --- | --- |
| `look.py frame.png [reference.png]` | How wide are the values, how much is vivid, what draws the eye? |
| `crop.py frame.png X Y W H [--scale 4]` | What does this spot look like up close? |
| `subject.py with.png without.png` | Does the object read as a black shape, separate from what is behind it, and end without a straight cut? |
| `textbox.py frame.png X Y W H` | Is this line of text large enough, with enough contrast? |
| `diff.py before.png after.png [--tolerance 8]` | What did my change alter, and where? |
| `flicker.py FOLDER` | Which pixels change while nothing moves? |
| `overdraw.py before.png after.png` | Did the overdraw view get darker? |
| `banding.py ramp.png` | Does a gradient show steps? |
 Lessons are named by slug: open `../gamedev/lessons/<slug>.md` when the gamedev skill is installed beside this one.

## Check a frame you rendered

A small fix needs steps 1 and 6 on one frame, and nothing else from this page. Work whose point is how it looks needs all of them.

**Choose the frames.** Take them at the player's resolution, from the player's camera, without debug text. For a scene: the normal view, the darkest place, the busiest moment, a grazing angle and the longest view. For an effect: the first frame, the brightest, the middle, the last tenth, and one with the effect touching the floor and a wall. For motion: 8 to 16 consecutive frames. One flattering frame proves little.

**Look in this order, and write one line for each step before you fix anything.** Name a place in the picture and what is there ("hard vertical line left of the flame, x 120"), since "looks good" cannot be checked. Going from small to large matters: once you have studied the details, you can no longer see what a player notices first.

1. **Small.** View it at a tenth of its size. What do you see first, second, third? Is that the order the game needs?
2. **Gray.** Do the subject, the ground and the distance still separate? If two things differ only in hue, they merge for many players and in poor light.
3. **Focus.** Compare the strongest spots that `look.py` marks with the thing the player needs. Something else in first place is a finding, or a choice you can give a reason for.
4. **Color.** How much of the frame is vivid, and is that share spent on what matters?
5. **Shape and light.** Fill the subject with black: can you still tell what it is and what it does? Do all shadows agree on one light? Does each object touch the ground with a dark contact?
6. **Full size, in crops.** Cut out and enlarge the silhouette of the subject, each place where two things meet, the border of every glow and shadow, the borders of transparent sprites, the four frame edges and all text. Open each crop as its own image. Flaws in effects live here, and a contact sheet hides them.
7. **Motion.** Step through the consecutive frames for popping, sliding feet, equal spacing where there should be acceleration, and flicker.
8. **Reference.** Put it beside the bar you set, at the same size, and name the largest difference.

**Then act.** Pick the finding a player would notice first, change one thing, render the same frame again, and compare. Stop when a pass finds nothing a player would notice, or when the next fix costs more than it gives. Report what you left.

### Full-size frames, crops and slow motion

Slow motion here means more frames for each second of game time, which shows the pops that 60 fps hides. The simulation may only move at its own tick rate: at 60 physics ticks per second and no interpolation, 240 frames per second shows each position four times.

| Engine | Two seconds at 240 frames per second of game time |
| --- | --- |
| Godot | `godot --path . --resolution 1920x1080 --write-movie shots/f.png --fixed-fps 240 --quit-after 480` (a window is needed, and the `shots` folder must exist) |
| Unity | Set `Time.captureDeltaTime = 1f / 240f`, then in a coroutine, 480 times: `yield return new WaitForEndOfFrame(); ScreenCapture.CaptureScreenshot($"shots/f{i:000}.png");`. A second argument of 2 doubles the size. Anything driven by `Time.unscaledTime` does not slow down |
| Unreal | `-deterministic -fps=240` with `-csvExecCmds="240:HighResShot filename=f240 1920x1080,244:HighResShot filename=f244 1920x1080"` inside the full command in [unreal-recipes.md](engines/unreal-recipes.md), one entry for each frame you want |
| Browser | Step the game by 1/240 s through its own debug hook and call `page.screenshot()` after each step ([web-recipes.md](engines/web-recipes.md)) |

These lines were put together from the documentation and the recipe pages and have not been run at 240, so try one on a few frames first.

## Measurements

A number here points at a place to look. It does not say that the picture is good: a flat poster and a foggy morning have a narrow value range on purpose. Trust the change between two versions of a frame, or the gap to a reference, more than any fixed limit.

### One frame: value, color and where the eye goes

`look.py` prints the numbers and makes one picture with six views: the frame, the same with the strongest spots marked, gray, three tones, a tenth of the size, and color strength (white is vivid).

L and chroma are OKLab, where equal steps look about equal. How to read the output:

- **Spread** (p95 minus p5): on two versions of one landscape in this handbook it was 0.27 for the flat one and 0.58 for the repaired one. If a scene should read clearly and the spread is small, go to `value-grouping`.
- **Three tones:** good groups give a few large shapes. Confetti means detail competes with form. One tone nearly everywhere means the values are bunched.
- **Black and white:** a share above a few percent in a lit scene is lost detail. Check exposure and tone mapping (`photographic-exposure`, `tone-mapping`).
- **Vivid:** the share that shouts. If it is large, or lands on the background, go to `color-harmony-and-saturation-budgets`.
- **Spots:** the places that differ most from what surrounds them, 1.00 being the strongest. If the second is above 0.9, nothing leads. It is only contrast of lightness and color at one scale: it does not know that faces, motion and text attract people, and a dark tree at the frame edge can win.

### One object or effect: silhouette, separation, cut edges

Render the same frozen frame twice, with the object and without it, and give both to `subject.py`. A cut in a glow is hard to see on a busy background and easy to find in the difference.

- `silhouette.png` is the subject in black. If you cannot name the object or its action from it, neither can a player at a distance (`silhouette-readability`).
- A high share of the **outline** close to the background in lightness means the object sinks into it there. Ignore this line for glows and smoke, which should fade out.
- A long **straight edge** on something that should be round or soft is a sprite cut by its quad, by a texture border or by a light's range. Tested by adding one glow to a real render twice: whole, the longest edge was 0 px; cut by an 80 px square, 79 px. A box or a wall has straight edges by right.

### Text

`textbox.py` takes a box around one line of text, with a little background on every side. Text that carries information needs at least 4.5:1 against its background, large text 3:1. Microsoft's guideline for the default size at 1080p is 26 px on console and 18 px on PC and VR, measured as body height, from the top of the tall letters to the bottom of the hanging ones. So box a word with both, such as "Ship". Over a moving background, measure the worst frame. The box needs a plain background: on a busy one the result means little, and that is a finding too.

## Common flaws

The first fix is where to start. If it does not change the sign, the cause is another one: open the lesson, which lists the rest.

| What you see | Where to look | First fix | Lesson |
| --- | --- | --- | --- |
| **Looks flat** | Small spread, or near and far share one gray | Move the subject and its background apart in lightness | `value-grouping`, `depth-layers` |
| **Muddy** | Middle grays everywhere, shadows without a hue | Give a clear light and dark, then tint the shadow with what lights it | `warm-light-cool-shadow` |
| **Garish** | Large vivid share, several hues of equal area | Keep one vivid place and calm the rest | `color-proportion` |
| **Busy** | Three-tone view is confetti | Remove detail and contrast away from the subject | `areas-of-rest-and-detail-density` |
| **No focus** | First and second spot close in strength, or on the wrong thing | Lower the rival before raising the subject | `composition-and-focal-point` |
| **Subject lost** | Outline merges in gray | Change the lightness behind it, or add a rim light | `silhouette-readability`, `key-to-fill-ratio` |
| **Awkward touching lines** | Two contours just meet in a crop | Overlap them clearly or pull them apart | `tangents-and-depth-clarity` |
| **Floating objects** | No dark line at the contact | Add contact occlusion, then check shadow bias | `cast-shadows` |
| **Shadows disagree** | Draw lines from object to shadow | Use one main light, and rebake or remove the others | `light-direction` |
| **Looks like plastic** | The same highlight on every material | Set roughness for each material before touching its color | `reading-materials` |
| **Everything glows** | Bloom on surfaces that emit nothing | Raise the bloom threshold, keep high values for real sources | `hdr-bloom` |
| **Square or cut-off sprite** | Straight line in `subject.py`, or in a crop with levels pushed up | Fade alpha to 0 before the texture edge; check atlas padding | `explosions-fire-and-smoke` |
| **Hard line where smoke meets the floor** | Crop at the contact | Soft particles: fade by scene depth | `explosions-fire-and-smoke` |
| **Hard-edged patch of light** | Border of the glow on the ground | Let the light fall to 0 inside its range, decal or texture; check the border of the shadow map | `hard-and-soft-light`, `shadow-maps` |
| **Dots or a grid over soft areas** | 4x crop, still frame | Dithered transparency or noise without temporal filtering: use more samples, a blur pass or real blending | `ordered-dithering`, `denoising` |
| **Stripes in a gradient** | Ramp test below | Dither before the 8-bit output | `beautiful-gradients` |
| **Repeating pattern on the ground** | The long view, small | Break it with a second scale or a blend mask | `anti-tiling` |
| **Crawling or stair-stepped edges** | Crop in motion | Anti-aliasing for edges, mipmaps for textures | `anti-aliasing`, `mipmaps` |
| **Flickering patch** | Flicker mask below | Separate the two surfaces | `z-fighting` |
| **Seams, bright lines between tiles** | Crop where pieces join | Extend tile borders in the atlas, snap pieces to the grid | `texture-atlas`, `modular-kits` |
| **Weightless motion** | Equal distance between consecutive frames | Change the spacing before the pose | `timing-and-spacing` |
| **Text hard to read** | `textbox.py` | Size first, then contrast, then a plain backing | `readable-text` |
| **Interface looks amateur** | Left edges that nearly line up, random gaps | Snap to one grid and one set of gaps | `grids-and-alignment`, `spacing-systems` |
| **Assets do not belong together** | Side by side at final size | Agree on edge, value and detail rules, then fix the odd one | `art-direction` |
| **Looks like a default** | Centered, everything sharp, everything glowing, teal and orange | Give each default a reason or change it | `ai-default-look` |

## Compare with a reference

Set the bar before you build, so that the result does not choose it.

1. **Pick for the same job.** A frame of a shipped game with a similar camera, subject size and time of day, or an earlier version of this game that people liked. Use two or three, so that you match a standard and do not copy one picture.
2. **Match the conditions.** Same size, same crop, no interface in either one. A trailer or store image may be retouched, so prefer a frame from play.
3. **Describe before you judge.** Write what the reference does in five parts: value groups, color shares, edges, level of detail, light. Then the same five for yours. The gaps are your list.
4. **Measure both.** `look.py mine.png reference.png` prints the same lines for each. Explain a large gap, or close it. Do not chase the numbers, because a different scene has different ones.
5. **Compare in both orders.** Ask which is better with yours first and then with yours second. If the answer changes with the order, there is no verdict.
6. **Use an early clean frame as the reference for glitches.** The same place before the effect started, or before your change, shows what does not belong.

Keep reference pictures out of the project and the build: they belong to somebody else.

## What your own eye is worth

Measured on vision models in published tests. Models change, so read this as the direction of the error and not as today's score.

- **It misses glitches and invents them.** On 1,000 game images, half with a glitch, the best model in one table was right 83% of the time; one missed about half of the glitches and another accused 40% of the clean images. In the same study the best score at judging two versions of a scene was 45% ([VideoGameQA-Bench](https://arxiv.org/html/2505.15952v2), 2025). Confirm a suspected flaw in a crop or a number before you fix it, and let `diff.py` say where two pictures differ.
- **It loses small things.** When the answer filled under 0.5% of the picture, GPT-4o was right 66% of the time, and 76% with a crop around it ([Zhang et al.](https://arxiv.org/html/2502.17422v1), 2025). People who knew the place made those crops, so cover the frame in tiles when you do not.
- **It does better beside a clean frame.** That raised recall and F1 in all five models tried ([RESP](https://arxiv.org/html/2604.11082v1), 2026).
- **It cannot settle close calls.** On 300 pairs of interfaces with a known winner, verdicts that had to hold in both orders were near random ([WiserUI-Bench](https://arxiv.org/html/2505.05026v4), 2025). Models did better when two designs differed a lot ([MLLM as a UI Judge](https://arxiv.org/html/2510.08783v1), 2025).
- **It tends to favor its own work.** Measured on image captions ([Philautia-Eval](https://arxiv.org/html/2604.11589v1), 2026). We found no such test on game frames.
- **It improves with outside evidence, and rarely without** ([Kamoi et al.](https://arxiv.org/abs/2406.01297), a 2024 survey of language models). Seeing the render counts: plots got better when the model saw the picture it had made ([MatPlotAgent](https://arxiv.org/html/2402.11453), 2024).

So use your eye to find and describe candidates, and a crop, a number, a reference or a person to settle them. Whether something is beautiful or right for this game is the user's decision: show them the frame and the weakest point you found. If you cannot open images at all, say so, run the measurements and call the look unchecked.

## Before and after, with a tolerance

Keep the camera, the scene and the time fixed. Change one thing. Take a picture before and after, and compare them with `diff.py`.

Read the numbers, then open `diff.png`, which marks the changed pixels in magenta. Three things to learn from it:

- **How much.** 0 pixels means the change had no visible effect. That can be good (a refactor) or bad (your fix did nothing).
- **Where.** A box around the object you edited is expected. Changes far from it are side effects.
- **How big per pixel.** Raise the tolerance until noise disappears (anti-aliasing, dithering, GPU differences). Start near 8 out of 255.

In JavaScript, `pixelmatch` does the same job and counts pixels over a color threshold. See [web recipes](engines/web-recipes.md).

## Golden images

A golden image is a screenshot you accepted once and keep in the repo. Later runs compare against it.

- Make it on the same kind of machine that will run the check. Different GPUs and drivers shift pixels.
- Fix everything that moves: camera, random seed ([determinism.md](determinism.md)), time of day, animation frame, window size, resolution scale.
- Hide what you do not care about: the FPS counter, the mouse cursor, debug text.
- Update the golden file on purpose, in the same commit as the change that moved it.
- Playwright Test has `toHaveScreenshot()` with `--update-snapshots`. Unreal has a Screenshot Comparison Tool, with output in `Saved/Automation/Comparisons`.

## Debug views: see the thing the fix is about

A normal screenshot hides the cause. Switch to a view that shows it, take a picture, and compare.

| Engine | How to switch |
| --- | --- |
| Godot | `get_viewport().debug_draw = Viewport.DEBUG_DRAW_OVERDRAW` (also `DEBUG_DRAW_WIREFRAME`, `DEBUG_DRAW_NORMAL_BUFFER`). Use the constant names, not numbers, because the numbers changed between Godot 3 and 4. Set it back to `DEBUG_DRAW_DISABLED` after. |
| Unreal | Console: `viewmode wireframe`, `viewmode unlit`, `viewmode lightingonly`, `viewmode shadercomplexity`, `viewmode lightcomplexity`. In packaged builds these may be blocked. |
| Unity (URP) | Rendering Debugger: Window > Analysis > Rendering Debugger in the Editor, Ctrl+Backspace in a development build. It has overdraw and wireframe modes. In built players it needs "Strip Debug Variants" turned off in URP Global Settings. |

What each one tells you:

- **Overdraw** (additive blending): brighter means more layers drawn on the same pixel. Compare the mean brightness before and after with `overdraw.py`. A particle or UI fix should lower it.
- **Wireframe**: shows triangle density and stray geometry, such as a mesh hidden inside a wall.
- **Normals**: flat color blocks where you expected a smooth gradient point to bad normals or smoothing groups.
- **Unlit / base color only**: separates a texture problem from a lighting problem.
- **Shader or light complexity**: a heat map. Count the red and white pixels before and after.

## Z-fighting and flicker: diff consecutive frames of a still camera

Put the camera where it shows the problem. Freeze everything that moves. Capture 30 frames into one folder and run `flicker.py` on it. It compares each frame with the one before.

A still scene should give 0. Anything above 0 is flicker, noise or something that is still moving. If it is not 0, find out which: look at where the changed pixels sit. A clean patch on the overlapping surfaces points to z-fighting. The edges of objects point to anti-aliasing jitter (temporal AA moves the sample each frame). Turn TAA off for the test, or the check will always fail. `flicker.png` shows every pixel that ever changed.

## Color banding on a gradient

Draw a full-screen black-to-white ramp in the engine (a quad with a UV-based color, or a UI gradient). Take a screenshot and run `banding.py` on it, which counts the steps along one row.

A smooth 8-bit ramp across 1920 px has at most 256 steps, with flat runs of about 7 px. A longest run of 30 px or more shows visible bands. Dithering or noise added before output breaks flat runs into fine grain, so after a debanding fix the longest run should drop. Check the dark end of the ramp: it bands first.

## Sources

- https://bottosson.github.io/posts/oklab/
- https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101
- https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102
- https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html
- https://docs.unity.com/en-us/engine/6000.7/script-reference/unityengine/time/capturedeltatime
- https://dev.epicgames.com/documentation/en-us/unreal-engine/taking-screenshots-in-unreal-engine
- https://docs.godotengine.org/en/stable/classes/class_viewport.html
- https://dev.epicgames.com/documentation/en-us/unreal-engine/viewport-modes-in-unreal-engine
- https://dev.epicgames.com/documentation/en-us/unreal-engine/screenshot-comparison-tool-in-unreal-engine
- https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/features/rendering-debugger.html
- https://playwright.dev/docs/test-snapshots
- https://github.com/mapbox/pixelmatch
