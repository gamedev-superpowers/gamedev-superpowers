## The corners cost as much as the middle

Valve's 2015 headset drew 1512 by 1680 pixels for each eye, 90 times a second. That is 457 million pixels a second for both eyes, before any pixel is drawn twice. Then the lens warp throws the corners away. With the ==hidden-area mesh== in place the count was about 378 million, 17 percent less, for a picture that looks the same.

You can check the geometry on paper. A circle as tall as that buffer has a radius of 840 pixels and is cut a little at the sides. It covers about 84 percent of the rectangle. The demo counts its own mask from a real draw and gets 16 percent hidden. Every headset has its own lens shape, so take the mesh from the runtime and never build a circle yourself.

## Why the order matters

A GPU can compare a pixel's depth with the buffer before it runs the pixel shader. ==If something nearer is already there, the shader never starts.== The mesh uses that. It is drawn first, at the nearest depth the buffer can hold, so every later triangle in the corners loses.

Three details decide whether it works:

- **Position.** OpenXR gives the points on a plane one meter in front of the eye. They need the projection matrix of that eye. The two eyes are not mirror images on every headset.
- **Depth.** Overwrite the projected depth with the nearest value. That is 0 in the usual setup and 1 with reversed Z.
- **Culling.** Turn it off. OpenVR warns that the winding can differ between headsets and between eyes.

The mesh does nothing for passes that ignore depth. A sky drawn with the depth test off shades the corners. So does every full-screen effect. OpenXR also offers the opposite mesh, the visible area, and drawing an effect with that instead of a full-screen triangle brings the saving back.

## Black next to the picture

Our first version of the demo had a fault worth knowing. We compared the lens picture with the mesh on and off, and 224 of 184,320 pixels differed. The lens read right up to the edge of the mesh. Texture filtering mixes neighboring pixels, and MSAA mixes samples inside one, so ==a little black leaked in==. We ended the lens circle 2 percent before the mesh and the difference fell to zero.

Bloom and blur read much further than one pixel. Unity has a setting for this, `XRSettings.occlusionMaskScale`, which moves the mask outward so that a blur finds real colors. The extra ring of pixels has to be paid for.

## A controller that acts early

Now for the bursts. The timer you read belongs to the previous frame, and one or two more frames are already queued. If you ==react when a frame is late==, at least one more late frame follows.

Valve's answer has three rules. At 90 Hz the frame lasts 11.1 ms:

| Rule | Condition | Action |
| --- | --- | --- |
| Too high | Last frame over 90 percent, 10.0 ms | Drop two levels |
| Heading there | Last frame over 85 percent, 9.4 ms, and a straight line through the recent frames passes 90 percent | Drop two levels |
| Room to spare | Last three frames under 70 percent, 7.8 ms | Rise one level |

After any change it waits two frames, so that it judges the new size and not the old one.

The levels are 15 percent apart in pixels, not in width. One step up from just under 70 percent lands near 80 at most, well clear of the drop line. That gap is what stops the size from bouncing.

Here is the whole controller in Python 3 with a burst of smoke to test it. The cost model is ours: 15 percent of the frame does not depend on pixels, and full smoke adds 90 percent to the pixel work.

```python
from math import sqrt

VSYNC = 1000 / 90
LOW, PREDICT, HIGH = 0.70 * VSYNC, 0.85 * VSYNC, 0.90 * VSYNC

# Each step shades 15% more pixels. Level 0 repeats the smallest size.
levels = [0.8]
scale = 0.8
while scale <= 1.4:
    levels.append(scale)
    scale *= sqrt(1.15)

def choose(level, waited, ms):
    """ms[-1] is the last finished frame. Returns the level to use next."""
    down = 1 if level == 2 else level - 2
    rise = ms[-1] - ms[-2]
    if waited >= 5:
        rise = max(rise, (ms[-1] - ms[-3]) / 2)
    if waited >= 3 and ms[-1] > HIGH:
        level = down
    elif waited >= 4 and ms[-1] > PREDICT and ms[-1] + rise > HIGH:
        level = down
    elif waited >= 5 and max(ms[-3:]) < LOW:
        level += 1
    return max(0, min(level, len(levels) - 1))

def play(adaptive, full_cost=9.5, visible=0.83):
    level = queued = 4
    changed, late, ms = -9, 0, [8.0, 8.0, 8.0]
    for frame in range(300):
        level = queued                        # last frame's choice arrives now
        if adaptive:
            queued = choose(level, frame - changed, ms)
            if queued != level:
                changed = frame
        size = levels[level] if adaptive else 1.0
        smoke = min(1, max(0, frame - 100) / 14) if frame < 200 else 0
        pixels = size * size * visible * (1 + 0.9 * smoke)
        ms.append(full_cost * (0.15 + 0.85 * pixels))
        late += ms[-1] > VSYNC
    return late, max(ms)

for name, adaptive, visible in [("neither", False, 1.0), ("mesh only", False, 0.83), ("mesh + adaptive", True, 0.83)]:
    late, worst = play(adaptive, visible=visible)
    print(f"{name:16} {late:3} late frames, worst {worst:.1f} ms")
```

It prints:

```text
neither           96 late frames, worst 16.8 ms
mesh only         93 late frames, worst 14.2 ms
mesh + adaptive    0 late frames, worst 10.2 ms
```

The mesh alone barely changes the number of late frames. It lowers every frame by the same share, and this burst is larger than that share. Its value is the space it gives the controller: the picture stays larger before, during and after the smoke. Make the smoke arrive in 3 frames instead of 14 and run it again: one frame is late. A controller that reads the past cannot see a jump that happens between two frames.

## Change the viewport, not the target

Creating a render target takes time, and doing it in the middle of a spike makes the spike worse. ==Allocate once at the largest size== and draw into a part of it. Every shader that reads the buffer then needs the size of the part in use. Forget one, and that effect slides or stretches whenever the size changes.

The largest size costs memory all the time. Valve lists 342 MB per eye for 1.4 times the resolution with 8x MSAA, and 97 MB at 1.0 with 4x. Eyes drawn one after the other can share one target.

## Where it stops

Valve's first version went down to 0.65. ==Text became very hard to read==, so the later one stops at about 0.8. If the lowest level is still too slow, it asks the headset to show each frame twice and turn it to match the head.

Leave some of the GPU unused as well. The compositor and the desktop need it too, and Valve plans for 10.0 ms of the 11.1 for that reason.

## When it goes wrong

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Corners are black, GPU time is the same | The mask is drawn after the scene, or the frame is waiting for the CPU | Draw it first; check which processor is late |
| Dark rim at the edge of the view | Blur or bloom reads the masked corners | Scale the mask outward, or clamp the samples to the visible area |
| One eye has a crescent missing | Both eyes use the same mask or the same projection | Fetch and place it per eye |
| Mask is wrong after the player adjusts the headset | The changed event is ignored | Fetch the mask again for that view |
| A hitch at each size change | A new target is created | Change the viewport only |
| Size bounces in a still scene | Rise and drop limits are too close for the step size | Keep the step smaller than the gap between them |
| Size falls but GPU time does not | The cost is in shadows, vertices or a fixed-size pass | Profile by pass; pixels are not the problem |

## Sources

- Alex Vlachos, *Advanced VR Rendering*, GDC 2015, pages 59 to 64: https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf
- Alex Vlachos, *Advanced VR Rendering Performance*, GDC 2016, pages 41 to 47: https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf
- Valve, *The Lab Renderer*, ValveCamera.cs: https://github.com/ValveSoftware/the_lab_renderer/blob/master/Assets/TheLabRenderer/Scripts/ValveCamera.cs
- Khronos, *XrVisibilityMaskKHR*: https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrVisibilityMaskKHR.html
- Valve, *IVRSystem::GetHiddenAreaMesh*: https://github.com/ValveSoftware/openvr/wiki/IVRSystem::GetHiddenAreaMesh
- Unity, *XRSettings.occlusionMaskScale*: https://docs.unity3d.com/ScriptReference/XR.XRSettings-occlusionMaskScale.html
