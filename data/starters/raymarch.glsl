float sphere(vec3 p, float radius) { return length(p) - radius; }

// The smaller of two distances, with a soft seam that is k wide.
float smoothMin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

// The distance from p to the nearest surface. This is the whole scene.
float scene(vec3 p) {
    float left = sphere(p - vec3(-0.6, 0.0, 0.0), 0.7);
    float right = sphere(p - vec3(0.6, 0.0, 0.0), 0.7);
    float ground = p.y + 0.8;
    return min(smoothMin(left, right, 0.35), ground);
}

// The distance grows fastest straight away from the surface.
vec3 normalAt(vec3 p) {
    const vec2 e = vec2(0.001, 0.0);
    return normalize(vec3(
        scene(p + e.xyy) - scene(p - e.xyy),
        scene(p + e.yxy) - scene(p - e.yxy),
        scene(p + e.yyx) - scene(p - e.yyx)
    ));
}

// How far the ray gets before it hits something, or -1.
float march(vec3 start, vec3 dir) {
    float t = 0.0;
    for (int i = 0; i < 200 && t < 40.0; ++i) {
        float d = scene(start + dir * t);
        if (d < 0.001) return t;
        t += d;
    }
    return -1.0;
}

void mainImage(out vec4 color, in vec2 pixel) {
    vec2 uv = (2.0 * pixel - iResolution.xy) / iResolution.y;
    vec3 start = vec3(0.0, 0.4, 3.5), dir = normalize(vec3(uv, -2.0));
    vec3 light = normalize(vec3(0.6, 0.8, 0.5));
    float t = march(start, dir), bright = 0.02;
    if (t > 0.0) bright = 0.05 + 0.95 * max(dot(normalAt(start + dir * t), light), 0.0);
    color = vec4(vec3(sqrt(bright)), 1.0);
}
