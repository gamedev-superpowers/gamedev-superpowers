# Fixed-point math

Also called: fixed point, fixed-point arithmetic, 16.16, fixed_t, FRACBITS, Q16.16, integer math determinism, cross-platform determinism, float vs fixed, FixedMath, deterministic floats.

Whole numbers that give the same result on every machine. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fixed-point-math/

## Symptoms

- objects teleport or wrap around when they go far from the origin
- slow movement stops completely because small steps round to 0
- replays diverge only between platforms or compiler settings
- jittery rotation from a coarse sine table
- audio crackles or clips after gain changes in integer DSP code

## Use it when

Lockstep or rollback games, replays that must play back identically, simulations shared between different CPUs or compilers, and audio or DSP code on hardware without a fast FPU. Not worth it for rendering or any code whose results never need to match across machines; floats are faster to write and fast enough on modern hardware.

## Not when

Don't use fixed-point for rendering, UI, audio effects, or any code whose results never need to match across machines; floats are simpler and fast. If the game isn't lockstep, rollback or replay-critical, or ships on one platform and build, a float simulation with a fixed timestep and a seeded RNG is usually deterministic enough, but test it. Look for an existing library before writing your own.

## Targets and checks

Unit test every operation against double precision over the expected range, and require an error of at most one unit of the last place (2^-16 for 16.16) for add, subtract, multiply and divide. Give sine and atan2 their own limit: a 4096-entry table with linear interpolation is good to about 3e-7, which is one unit in 16.16 but more than a thousand units with 32 fractional bits. Run a fuzz test of millions of random pairs that compares results with a wider type to catch overflow. Test edge cases: multiplying maximum values, divide by zero, negative rounding, sqrt(0), atan2(0, 0). Run the same simulation on two platforms (for example Windows x64 and Android ARM) and compare the state hash after 100,000 ticks. Search the simulation module for float and double: the count should be 0. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Introduce a Fixed type for all simulation state: int64 storage with 32 fractional bits (or int32 with 16 if range allows), operators +,-,* (128-bit or split multiply, then >> FRAC with rounding), / (pre-shift, check divide-by-zero), comparisons, saturating variants, and conversions from float only at load time or for display. Provide sin/cos via a 4096-entry table with interpolation, sqrt via integer Newton steps, and atan2 via table. Add unit tests that compare with double precision over the expected range and a fuzz test for overflow. Ban float in the simulation module with a lint rule.

- **Unity:** No fixed-point type in the engine or Unity.Mathematics. Write or adopt a Fixed struct for simulation code, keep it in a separate assembly with no UnityEngine float maths, and convert to Vector3 only for rendering.
- **Unreal:** No engine fixed-point type. Implement one in a plain C++ module (int64 with operators), keep it out of Blueprint-exposed gameplay floats, and convert to FVector for display.
- **Godot:** No built-in fixed type, but GDScript ints are 64-bit, so a 32.32 or 48.16 scheme works in script; use C# or GDExtension for heavy maths and convert to Vector3 for nodes.

## Traps

Multiplying two 16.16 values in 32 bits, which overflows as soon as the result reaches 0.5, because the raw product carries 32 fractional bits. Picking one scale for everything, so world positions overflow while small velocities round to zero. Converting from float at runtime inside the simulation, which brings back float differences. Mixing signed shifts and rounding modes across compilers. Building the lookup table at startup with the platform sin(), which can differ by machine, instead of shipping it as data. Note that the released Linux DOOM source divides via double in FixedDiv2, so even classic 'fixed-point' code is not automatically float-free.

## In VR

Rendering in VR should stay in floats, but if a VR game uses lockstep or rollback, cross-play between Quest (ARM), PC VR (x86) and PSVR2 (x86) is exactly the case where float results can differ. Keep the shared simulation in fixed point and quantize tracked head and hand poses into it at a known precision.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [DOOM source: m_fixed.c — 16.16 fixed point](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/m_fixed.c) (id Software, 1997). FixedMul and FixedDiv: 16.16 maths with FRACBITS 16, multiply through a 64-bit intermediate, and an overflow guard in FixedDiv.
- [DOOM source: tables.c — lookup tables](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/tables.c) (id Software, 1997). Precomputed finesine, finetangent and tantoangle tables replace sin and atan calls at runtime.
- [Graphics Programming Black Book, Ch. 63: Floating-Point for Real-Time 3-D](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-63.md) (Michael Abrash, 1997). Why 3D programmers used fixed point up through the 486, and why the Pentium's pipelined FPU made floating point the better choice for Quake.
- [Floating Point Determinism](https://gafferongames.com/post/floating_point_determinism/) (Glenn Fiedler, 2010). Collects what developers report about getting identical float results across machines: same compiler, same instruction set and controlled FPU settings, or switch to fixed point.
- [CMSIS-DSP](https://arm-software.github.io/CMSIS-DSP/latest/) (Arm, 2024). A widely used embedded DSP library with q7, q15 and q31 fixed-point versions of filters and transforms, the format family used in audio on chips without a fast FPU.
- [Determinism](https://box2d.org/posts/2024/08/determinism/) (Erin Catto). See why parallel creation order and floating-point contraction affect repeatability.
- [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM) (Yossarian King (Blackbird Interactive), 2017, Minutes 33 to 37). Why a shipped strategy game wrote its own fixed-point library, what the operators have to handle, and how a 32.32 format still overflowed on squared distances across large maps.
