## A mirror in a room with no shadows

Fill every incoming direction with one unit of radiance. Give a mirror a reflectance of one at every angle. If you roughen the mirror, more directions contribute to the reflection. All those directions show the same white room, so ==the mirror should stay white==.

This is a ==white furnace test==. Read the result in linear light before exposure or display mapping. A tone curve can hide both energy loss and values above one.

## Where the missing light went

A single-scatter microfacet model follows one reflection off one tiny mirror. Some of those paths run into another facet before reaching the camera. Smith masking and shadowing account for that obstruction. A lossless surface would reflect the blocked light again. ==Stopping after the first encounter loses those paths.==

For one viewing direction, integrate the BRDF times the projected area factor over all light directions. The result is the ==directional albedo== E. A value of 0.7 means that 30% of the white-room response is missing from this model at this angle.

Looking straight down the normal makes this test particularly easy to reproduce. Let μ be the cosine of the light angle. Every azimuth gives the same answer, so the full circle supplies a factor of 2π. The halfway vector has squared normal component (1 + μ) / 2. With Fresnel fixed at one, the GGX distribution D and correlated Smith visibility V give the integrand.

```text
E = 2π integral from 0 to 1 of D × V × μ dμ
alpha = roughness²
D = alpha² / (π × (1 + (alpha² − 1) × (1 + μ) / 2)²)
V = 0.5 / (μ + sqrt(μ² × (1 − alpha²) + alpha²))
```

At roughness 1, D becomes 1 / π and V becomes 0.5 / (μ + 1). The integral reduces to the area under μ / (μ + 1), which is **1 − ln 2**, about 0.30685. This is a useful independent check on a shader implementation.

## Run a furnace without a renderer

This Python 3 program uses the midpoint of each interval in μ. It bakes E, the directional albedo, on a coarse grid and tests the compensation on a much finer one. ==An inaccurate lookup will show up== even when the code that applies it is correct.

```python
from math import log, pi, sqrt

def furnace(roughness, steps):
    a2 = roughness ** 4
    total = 0.0
    for k in range(steps):
        mu = (k + 0.5) / steps
        nh2 = (1 + mu) / 2
        D = a2 / (pi * (1 + (a2 - 1) * nh2) ** 2)
        V = 0.5 / (mu + sqrt(mu * mu * (1 - a2) + a2))
        total += D * V * mu
    return 2 * pi * total / steps

for roughness in (0.1, 0.25, 0.5, 0.75, 1.0):
    table = furnace(roughness, 512)
    reference = furnace(roughness, 131072)
    corrected = reference / table
    print(f"{roughness:.2f}  {table:.5f}  {reference:.5f}  {corrected:.5f}")

assert abs(furnace(1.0, 4096) - (1 - log(2))) < 1e-8
```
```plain
Puts a shiny material into a room in which every wall glows equally. A material that loses no light would look exactly as bright as the walls. This formula comes out darker.

1. Go through all directions from which light can come, and add up what the material sends back.
2. A rough surface has tiny hills that stand in each other's way. The formula drops the light that hits a second hill, although it would really bounce on and get out. The roughest surface keeps only 31%.
3. Print the result for five surfaces, once with 512 steps and once with 131,072. For a very smooth surface, 512 steps are too few, because they miss its narrow highlight.
4. The last column divides the exact value by the rough one. It should be 1. For the smoothest surface it is 2.7, and a correction built on it would make the material far too bright.
```

The columns are roughness, coarse E, fine E and the corrected result. At 0.1 roughness a mostly smooth mirror appears to need enormous compensation. The coarse integration missed the narrow peak. Increasing the lookup texture's dimensions alone cannot fix an inaccurate integral at each entry. Concentrate samples around the peak or use a better quadrature rule.

The demo averages over the **projected disk** of a sphere. Its pixels cover many view angles, so the roughest sphere's average differs from the 30.7% measured at its center.

## Two ways to return the energy

Kulla and Conty add a broad response constructed from the energy missing in both the incoming and outgoing directions. For a lossless isotropic reflector, use the cosine-weighted average Eavg of the table over view angles.

```text
Eavg = 2 integral from 0 to 1 of E(μ) × μ dμ
extra BRDF = (1 − E(light)) × (1 − E(view)) / (π × (1 − Eavg))
```

Integrate this extra lobe over incoming directions and its first factor contributes π × (1 − Eavg). The denominator cancels, ==leaving exactly the missing 1 − E(view)==. Skip the extra term when there is no measurable loss. Near Eavg = 1 the formula can divide two tiny numbers.

The shorter approximation in the lesson rescales the existing response. For unit Fresnel the scale is 1 / E(view). Both methods can return white in the furnace and still show different highlights under a small moving lamp. Compare both scenes. A tinted metal absorbs some energy at every encounter, so forcing every channel back to white would erase the material's color.

Eric Heitz derives the [masking and shadowing terms](https://jcgt.org/published/0003/02/03/paper.pdf). Kulla and Conty present the extra lobe in [Revisiting Physically Based Shading at Imageworks](https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_slides_v2.pdf). Emmanuel Turquin analyzes [practical compensation by rescaling](https://blog.selfshadow.com/publications/turquin/ms_comp_final.pdf).
