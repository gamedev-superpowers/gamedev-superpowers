## What the first fireball needs

The boss raises a hand. The animation plays smoothly until the first flame appears. On the next cast everything runs on time. A texture upload could cause this too, so check first. Capture the first cast with an empty cache and ==look for a wait on pipeline creation==. Then replay the same cast with the cache filled.

### Follow a single draw

A shader describes part of the work. The draw also needs a way to read the vertices, a target format, a sample count and rules for depth and blending. Direct3D 12 groups these and other choices into a [pipeline state object](https://learn.microsoft.com/en-us/windows/win32/direct3d12/managing-graphics-pipeline-state-in-direct3d-12). A driver may still need to prepare GPU code when it creates that object, even if you shipped compiled shader bytecode.

Suppose the flame draws into a different color format when you enable HDR. ==The shader can stay the same while the pipeline changes==. If you prepared only the first pipeline, the second can still cause a hitch. A new pipeline does not always mean that every shader is compiled again.

### Count the combinations you actually use

Twelve independent on/off switches give 2¹² combinations. If every combination appears in four passes with three state choices each, that makes 49,152 combinations. A flame that never casts shadows needs none of its shadow variants. ==Remove impossible combinations first==. You can also replace a switch that makes two shaders with an `if` inside one shader, but measure it, because the more general shader can cost more to run.

Record the states used by a route through the level, including rare attacks, changes of quality and any alternative vertex layouts. Ship the descriptions so the game can prepare the right pipelines for the active configuration. Treat any machine-specific cache as an optimization. Test the path where it is absent or incompatible.

### What happens on a miss?

When a pipeline is missing, the game can draw with a simpler one, the ==fallback==. One fallback for every draw can be wrong. A fallback that expects a different vertex layout could read the wrong attributes. One that writes opaque depth could hide the player behind the flame. During loading, prepare one fallback for each group of draws that share a vertex layout and depth rules. If a dangerous attack has no safe substitute, wait for its real pipeline before starting the encounter.

```text
Loading
    Prepare fallback pipelines and request the recorded states.
    Wait for every critical state to become ready or report a load error.

Draw
    Look up the full pipeline description.
    Ready       Draw with that pipeline.
    Missing     Mark pending and enqueue once. Use a compatible fallback.
    Pending     Use the fallback again.
    Failed      Report the error once and keep a safe substitute.

Worker completion
    Publish the finished pipeline or failure to the render thread.
```

When two draws ask for the same missing state, only one request should start. Keep the description and its resources alive until the job finishes. Publish results before reading them and retire handles only when the GPU is done with them.

### Check what the player paid

Compare ==loading time, first-use frame times== and how long a fallback stays visible. In [Unreal's PSO validation](https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine), a missing request and a request that finished too late call for different fixes. Record the missing combination or schedule the late request earlier. In [Godot's pipeline monitors](https://docs.godotengine.org/en/stable/tutorials/performance/pipeline_compilations.html), background specialization can continue while a generic shader draws. Watch for compilations at draw time.

Try the same encounter after changing quality. Check the actual first frame of the attack. Hiding the flame while the spell already deals damage would improve the timing graph at the player's expense.
