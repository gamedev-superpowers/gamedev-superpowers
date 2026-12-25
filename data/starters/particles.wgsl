struct Particle { pos: vec2f, vel: vec2f };
struct Frame { dt: f32, count: u32 };

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> frame: Frame;

// Dispatch count / 64 groups, rounded up.
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
    if (id.x >= frame.count) { return; } // the last group can have more threads than particles
    var p = particles[id.x];
    p.vel.y -= 1.8 * frame.dt;
    p.pos += p.vel * frame.dt;
    if (p.pos.y < -0.95) {
        p.pos.y = -0.95;
        p.vel.y = abs(p.vel.y) * 0.72; // the bounce keeps 72% of the speed
    }
    particles[id.x] = p;
}
