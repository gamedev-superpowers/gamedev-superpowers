## Why one light list per screen tile is not enough

A frame at `1920 × 1080` has `2,073,600` pixels. With `500` dynamic point lights, a simple forward shader computes `2,073,600 × 500 = 1.037 billion` light interactions in every frame. Overdraw, where a pixel is shaded more than once, comes on top. Most of those lights add nothing, because they are behind the camera, off to the side, or too far away to reach the pixel.

Tiled shading reduces that work. It divides the screen into square tiles, typically `16 × 16` pixels, and builds one list of lights for each tile. In a flat arena that works well. It works badly when one tile holds something near and something far, such as a railing `2 m` from the camera and an alley wall `80 m` from the camera.

```text
Side view of one 2D screen tile (one long sightline):

Camera -->  | rail (2 m) |   [empty air]   * * * *   | alley (80 m) | * *
            ^                                                         ^
            the tile keeps the lights from 2 m to 80 m in one list
```

Every pixel of the railing then loops over streetlamps `78 m` away. Clustered shading (Olsson, Billeter and Assarsson, HPG 2012) also divides each tile by view depth, the distance from the camera. That turns the view into a 3D grid of cells called ==clusters==, or froxels. The railing and the alley fall into different depth slices, so each pixel tests only the lights near its own depth.

---

## Equal slices and logarithmic slices

Suppose a camera sees from `near = 0.1 m` to `far = 1000 m`, and the grid has `24` depth slices (`nz = 24`).

With linear slicing, every slice has the same depth: `(1000 - 0.1) / 24 ≈ 41.66 m`. Slice `0` then reaches from `0.1 m` to `41.8 m`, which is most of what the player can walk up to. Slices `10..23` lie more than `416 m` away, where there is little to light.

==Logarithmic slicing==, also called exponential slicing, makes each slice deeper than the one before by the same factor. This matches perspective, where things shrink with distance, so clusters keep roughly the shape of a cube from the foreground to the horizon. Slice `i` starts at `near * pow(far / near, i / nz)`.

The shader needs the other direction: it knows the depth of a pixel and looks for the slice. With `viewZ` as the positive view depth, that is a logarithm, a scale and a bias:

```text
i = floor(nz * log(viewZ / near) / log(far / near))
  = floor(log(viewZ) * sliceScale + sliceBias)
```

With `near = 0.1 m`, `far = 1000 m` and `24` slices, each slice is `10000^(1/24) ≈ 1.468` times as deep as the one before:

| Slice | Near Z (m) | Far Z (m) | Thickness (m) |
| ---: | ---: | ---: | ---: |
| 0 | 0.10 | 0.15 | 0.05 |
| 4 | 0.46 | 0.68 | 0.22 |
| 8 | 2.15 | 3.16 | 1.01 |
| 12 | 10.00 | 14.68 | 4.68 |
| 16 | 46.42 | 68.13 | 21.71 |
| 23 | 681.29 | 1000.00 | 318.71 |

Slices `0..12` cover the first `14.7 m` in fine steps, and slices `16..23` still reach the distant city.

> [!TIP] Compute the scale and the bias once, on the CPU
> Pass `sliceScale = nz / log(far / near)` and `sliceBias = -nz * log(near) / log(far / near)` as uniforms. The slice is then `floor(log(viewZ) * sliceScale + sliceBias)`. Clamp the result to 0 through nz − 1, also at the far plane. The slides about DOOM (2016) give the same formula, with an extended near plane and far plane.

---

## How much memory the lists take

An example grid has `16 × 9 × 24 = 3,456` clusters. At `1920 × 1080` each of them covers `120 × 120` pixels of the screen. A finer grid of `32 × 18 × 24 = 13,824` clusters has tiles of `60 × 60` pixels. The first grid needs these buffers:

| Buffer | Element size | Count (`16 × 9 × 24`) | Total bytes |
| --- | ---: | ---: | ---: |
| `clusterAABBs` (view-space min/max) | 32 B (`vec4` × 2) | 3,456 | 110.6 KB |
| `clusterGrid` (`offset`, `count`) | 8 B (`u32` × 2) | 3,456 | 27.6 KB |
| `lightIndices` (compact global list) | 4 B (`u32`) | 3,456 × 64 at most | 884.7 KB |
| `lights` (pos, radius, color, intensity) | 32 B (`vec4` × 2) | 1,024 lights | 32.8 KB |

The boxes around the clusters are measured from the camera, so ==they stay the same when the camera moves==. Only the positions of the lights in view space change. Build the boxes again when the grid, the viewport or the projection changes, which includes the near and far distances.

---

## The three stages in WGSL

1. Build a box around each cluster in view space. Repeat this only when the projection or the grid changes.
2. Test the point lights against each box and write the hits into one shared list. This runs once per frame.
3. In the fragment shader, find the cluster of the pixel and ==fade each light to zero at its radius==.

Each box is an AABB, an axis-aligned bounding box, whose sides run along the axes of the camera. The example assumes a perspective camera that looks down negative Z, and standard WebGPU depth.

Put each stage in its own shader module. The two compute stages share the declarations of `ClusterParams` and `ClusterAABB`. The fragment helpers need the same `params` uniform, and read-only storage bindings for the lights and the spans.

### Build the cluster boxes

```wgsl
struct ClusterAABB {
    minPoint: vec4f,
    maxPoint: vec4f,
};

struct ClusterParams {
    invProj:    mat4x4f,
    gridSize:   vec3u,  // e.g. (16, 9, 24)
    zNear:      f32,
    screenSize: vec2f,  // pixels
    zFar:       f32,
    _pad:       f32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read_write> aabbs: array<ClusterAABB>;

fn screenToView(screenXY: vec2f) -> vec3f {
    let ndc = vec4f(
        screenXY / params.screenSize * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0),
        0.0, // near plane in WebGPU/D3D [0, 1] NDC depth
        1.0,
    );
    let view = params.invProj * ndc;
    return view.xyz / view.w;
}

// Intersect a view-space ray from the origin with the plane z = planeZ.
// Right-handed view space looks down -Z, so planeZ is negative.
fn rayToZPlane(rayDir: vec3f, planeZ: f32) -> vec3f {
    return rayDir * (planeZ / rayDir.z);
}

@compute @workgroup_size(1, 1, 1)
fn build_aabbs(@builtin(global_invocation_id) id: vec3u) {
    if (any(id >= params.gridSize)) { return; }

    let tileSize = params.screenSize / vec2f(params.gridSize.xy);
    let minPx = vec2f(id.xy) * tileSize;
    let maxPx = minPx + tileSize;

    // WebGPU/D3D screen origin is top-left; screenToView flips Y for NDC.
    let minView = screenToView(minPx);
    let maxView = screenToView(maxPx);

    let nz = f32(params.gridSize.z);
    let ratio = params.zFar / params.zNear;
    let sliceNear = -params.zNear * pow(ratio, f32(id.z) / nz);
    let sliceFar  = -params.zNear * pow(ratio, f32(id.z + 1u) / nz);

    let p0 = rayToZPlane(minView, sliceNear);
    let p1 = rayToZPlane(minView, sliceFar);
    let p2 = rayToZPlane(maxView, sliceNear);
    let p3 = rayToZPlane(maxView, sliceFar);

    let idx = id.x + id.y * params.gridSize.x + id.z * params.gridSize.x * params.gridSize.y;
    aabbs[idx].minPoint = vec4f(min(min(p0, p1), min(p2, p3)), 0.0);
    aabbs[idx].maxPoint = vec4f(max(max(p0, p1), max(p2, p3)), 0.0);
}
```
```plain
Divides everything the camera can see into small boxes, and works out where each box lies. It runs once for every box.

1. Cut the screen into tiles, for example 16 across and 9 down. Find two opposite corners of the tile that belongs to this box.
2. Turn the two corners into lines that start at the camera.
3. Cut the depth into slices. Each slice is thicker than the one before it by the same factor, so the slices close to the camera are thin.
4. The box is where the two lines cross the front and the back of the slice. Store its smallest and its largest corner.
```

### Collect the lights of each cluster

```wgsl
struct PointLight {
    posRadius: vec4f,      // xyz = view-space position, w = radius
    colorIntensity: vec4f, // rgb = linear color, w = intensity
};

struct ClusterSpan {
    offset: u32,
    count:  u32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read> aabbs: array<ClusterAABB>;
@group(0) @binding(2) var<storage, read> lights: array<PointLight>;
@group(0) @binding(3) var<storage, read_write> spans: array<ClusterSpan>;
@group(0) @binding(4) var<storage, read_write> lightIndices: array<u32>;
@group(0) @binding(5) var<storage, read_write> globalCounter: atomic<u32>;
@group(0) @binding(6) var<storage, read_write> overflowCount: atomic<u32>;

const MAX_LIGHTS_PER_CLUSTER: u32 = 64u;

fn sphereIntersectsAABB(center: vec3f, radius: f32, bmin: vec3f, bmax: vec3f) -> bool {
    let closest = clamp(center, bmin, bmax);
    let d = center - closest;
    return dot(d, d) <= radius * radius;
}

@compute @workgroup_size(64, 1, 1)
fn cull_lights(@builtin(global_invocation_id) gid: vec3u) {
    let clusterCount = params.gridSize.x * params.gridSize.y * params.gridSize.z;
    let c = gid.x;
    if (c >= clusterCount) { return; }

    let bmin = aabbs[c].minPoint.xyz;
    let bmax = aabbs[c].maxPoint.xyz;
    let totalLights = arrayLength(&lights);
    let maxIndices = arrayLength(&lightIndices);

    var localList: array<u32, MAX_LIGHTS_PER_CLUSTER>;
    var count: u32 = 0u;
    var overflowed = false;

    for (var i: u32 = 0u; i < totalLights; i++) {
        let l = lights[i];
        if (sphereIntersectsAABB(l.posRadius.xyz, l.posRadius.w, bmin, bmax)) {
            if (count < MAX_LIGHTS_PER_CLUSTER) {
                localList[count] = i;
                count++;
            } else {
                overflowed = true;
            }
        }
    }

    let offset = atomicAdd(&globalCounter, count);
    if (overflowed || offset + count > maxIndices) {
        atomicAdd(&overflowCount, 1u);
        spans[c] = ClusterSpan(0u, 0xffffffffu);
        return;
    }

    for (var j: u32 = 0u; j < count; j++) {
        lightIndices[offset + j] = localList[j];
    }
    spans[c] = ClusterSpan(offset, count);
}
```
```plain
Makes a list of lights for each box. A pixel then looks only at the lights that can reach it.

1. For each light, find the point of the box that is closest to it. If this point is within reach of the light, put the light on the list. A list has room for 64.
2. All lists share one long array. A shared counter gives each box its own part of it, so that no two boxes write to the same place.
3. Copy the list there, and note where it starts and how long it is.
4. If the list or the array is full, mark the box instead, and count it. The drawing code then goes through all lights for this box, which is slow but correct.
```

A span with the count `0xffffffffu` marks a cluster that overflowed. For it, skip the index buffer and loop over all local lights. Reset `globalCounter` and `overflowCount` to `0` before each dispatch, and keep the number of clusters times the cap per cluster within the range of the unsigned counter. With more than `1,024` lights, copy them into `var<workgroup>` memory in batches of 64. The threads of a workgroup then share one read of each light instead of fetching it again from video memory.

### Find the cluster of a pixel and fade its lights

```wgsl
fn clusterIndex(fragCoord: vec2f, viewZPos: f32, sliceScale: f32, sliceBias: f32) -> u32 {
    let tile = vec2u(clamp(
        fragCoord / (params.screenSize / vec2f(params.gridSize.xy)),
        vec2f(0.0),
        vec2f(params.gridSize.xy - vec2u(1u)),
    ));
    let slice = u32(clamp(
        floor(log(max(viewZPos, params.zNear)) * sliceScale + sliceBias),
        0.0,
        f32(params.gridSize.z - 1u),
    ));
    return tile.x
        + tile.y * params.gridSize.x
        + slice * params.gridSize.x * params.gridSize.y;
}

// Smooth window from Karis (SIGGRAPH 2013) so attenuation hits exact zero at radius.
fn pointLightAttenuation(dist: f32, radius: f32) -> f32 {
    let invSq = 1.0 / max(dist * dist, 1e-4);
    let r4 = pow(dist / radius, 4.0);
    let window = pow(clamp(1.0 - r4, 0.0, 1.0), 2.0);
    return invSq * window;
}
```
```plain
Two helpers for drawing with these lists.

1. The first finds the box in which a pixel lies. The tile follows from the place on the screen, and the slice from the logarithm of the depth. So no search is needed.
2. The second says how strong a light is at a distance. Real light never quite reaches zero. This curve is bent so that it does, exactly at the reach of the light. Without that, you would see where the light is cut off.
```

---

## What goes wrong

1. Square edges where a light stops. `1 / d²` never reaches zero. Without the smooth window above, a light that is missing from the next cluster ends at the border between the two, where `1 / d²` is still above zero.
2. Lamps that go missing. When a cluster holds more than `MAX_LIGHTS_PER_CLUSTER` lights, or the shared index buffer is full, a shortened list drops the later ones. That often leaves dark rectangles, and lamps flicker as the camera turns. Count the overflows, and show the number of lights per cluster as a heatmap in a debug view.
3. Lights without a limit. A local light that covers the whole view lands in every cluster. ==Give every local light a finite radius==, and handle directional lights outside the cluster loop.
4. The wrong sign of view-space Z. With this camera, use `-viewPosition.z`. Without the minus sign, the clamp before the logarithm moves every visible point to the near plane.
5. Transparent surfaces in a deferred renderer. Clustered forward shading (Forward+ in Unity URP and in Godot) lights opaque and transparent surfaces from the same cluster buffer and keeps hardware MSAA. A deferred renderer still needs a forward pass for the transparent ones.
6. Boxes that are too large. An axis-aligned box around a slanted cluster is larger than the cluster itself. In deep slices, or with a wide field of view, lights outside the cluster can still touch its box and make the list longer. Tests against the planes of the cluster, or smaller tiles, reduce that.
