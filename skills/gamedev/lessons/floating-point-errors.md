# Floating-point errors

Also called: floating point error, rounding error, epsilon comparison, IEEE 754, catastrophic cancellation, NaN, Kahan summation, machine epsilon, precision loss, approximately equal.

Numbers that are almost right, and the places where almost breaks a game. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/floating-point-errors/

## Symptoms

- if x == 1.0 never fires even though the debugger shows 1
- timer drifts after the game runs for a long time
- animation stutters only after hours of uptime
- character position becomes NaN and disappears
- money total is off by one cent
- object never reaches its target and keeps jittering
- acos returns NaN for two identical directions
- results differ between debug and release builds
- idle server behaves strangely after a few days

## Use it when

Read this when a comparison fails for no visible reason, when something drifts over a long session, or when two machines disagree. Use floats for positions, speeds and most math. Use integers for money, scores, item counts, tile coordinates and tick numbers, where every unit must be exact. Use a double for time since start. Use fixed point when every machine must get identical results.

## Not when

Do not add a tolerance to integer data or to a comparison such as >= that already handles overshoot. Do not switch a whole engine to doubles to hide one accumulating sum.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Magnitude of the value: the gap between floats grows with it.
- Width of the type: a double has far finer steps than a float.
- Number of operations on a running total: errors pile up.
- Subtraction of near equals: most correct digits cancel.
- Tolerance: too tight never matches, too loose matches the wrong things.
- Integer representation: exact within its range, so choose the unit and watch overflow.
- Compiler and processor settings: they can change the last digits.
- Order of additions: adding small values first loses less.
- Origin of positions: far from zero means coarse steps.

## Targets and checks

Start the game clock at a large value such as 100 hours and play through timers, animation and physics. Unit test the comparison helper at 0, near 1 and near 1,000,000. Run an accumulation for a simulated day and compare with the value computed from the tick count. Turn on floating-point exception traps or NaN asserts in a debug build. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Find where the code assumes exact arithmetic and fix each at its source. Replace == between floats with a tolerance taken from the unit, with an absolute floor near zero and a relative part for large values. Count frames, ticks, money and items in integers and derive float values from them. Keep time since start in a double or an integer and hand out float differences. Clamp inputs of acos and asin to -1..1, guard divisions by a length that can be zero, and check for NaN where values enter persistent state. Do not change every float to double: change the value whose magnitude or lifetime needs it.

- **Unity:** Mathf.Approximately allows about a millionth of the larger value, with a tiny floor near zero, and takes no tolerance of yours, so write your own for game units. Time.timeAsDouble gives time since start in double precision.
- **Unreal:** Use FMath::IsNearlyEqual and IsNearlyZero with a tolerance in your units. Keep long-running time in a double or an integer tick count.
- **Godot:** is_equal_approx uses a small internal tolerance that scales with the values, and is_zero_approx a small one for values near zero. A GDScript float is 64-bit, but Vector2 and Vector3 hold 32-bit numbers by default. Use your own tolerance for gameplay distances, and integers for counters.

## Traps

Testing floats with ==. Using the machine epsilon as a tolerance for large numbers, where it is smaller than one tick. Using only a relative tolerance when the answer should be zero. Adding a small step to a large total many thousands of times. Subtracting two large, nearly equal values and trusting the result. Converting a float clock to a double later, which cannot bring back the lost digits. Passing 1.0000001 to acos, which returns NaN: clamp to -1..1 first. Letting one NaN spread into positions, where it never goes away.

## In VR

A long session in a headset shows time and position precision faults as trembling hands or uneven animation, which reads far worse than on a screen. Test after hours of uptime, not only at start.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Floating-Point Arithmetic: Issues and Limitations](https://docs.python.org/3/tutorial/floatingpoint.html) (Python Software Foundation, 2026). The gentlest account of why 0.1 is not stored as 0.1.
- [Don't Store That in a Float](https://randomascii.wordpress.com/2012/02/13/dont-store-that-in-a-float/) (Bruce Dawson, 2012). A game programmer's table of what a float clock loses after an hour, a day and a week.
- [Comparing Floating Point Numbers, 2012 Edition](https://randomascii.wordpress.com/2012/02/25/comparing-floating-point-numbers-2012-edition/) (Bruce Dawson, 2012). Why no single tolerance works, and what to use near zero and far from it.
- [Patriot Missile Defense: Software Problem Led to System Failure at Dhahran, Saudi Arabia](https://www.gao.gov/assets/imtec-92-26.pdf) (U.S. General Accounting Office, 1992). The official account of a clock error that cost lives, with the drift per hour.
- [A matter of precision](https://tomforsyth1000.github.io/blog.wiki.html#%5B%5BA%20matter%20of%20precision%5D%5D) (Tom Forsyth, 2006). Argues against doubles too, and for integers in positions and time.
- [What Every Computer Scientist Should Know About Floating-Point Arithmetic](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) (David Goldberg, 1991). The long reference, for when you need to prove a bound.

Shipped games:

- **Kerbal Space Program**: Keep the ship near the origin and near zero velocity, hold the true values in doubles, and compute unpowered orbits from time instead of integrating them. [Unite 2013 - Building a new universe in Kerbal Space Program](https://www.youtube.com/watch?v=mXTxQko-JH0)
