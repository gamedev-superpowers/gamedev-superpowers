#include <cmath>
#include <fstream>

struct Vec3 { float x, y, z; };
static Vec3 operator+(Vec3 a, Vec3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static Vec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static Vec3 operator*(Vec3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

struct Sphere { Vec3 center; float radius; };

// dir must have length 1. A hit has to lie in front of the start and closer than tMax.
bool hitSphere(const Sphere& s, Vec3 start, Vec3 dir, float tMax, float& tHit) {
    Vec3 toStart = start - s.center;
    float b = dot(toStart, dir), c = dot(toStart, toStart) - s.radius * s.radius;
    float underRoot = b * b - c;
    if (underRoot < 0) return false;
    float root = std::sqrt(underRoot);
    float t = -b - root;                // where the ray goes in
    if (t <= 1e-4f) t = -b + root;      // it started inside, so where it comes out
    if (t <= 1e-4f || t >= tMax) return false;
    tHit = t;
    return true;
}

int main() {
    const int W = 320, H = 180;
    const Sphere ball{{0, 0, -3}, 1};
    std::ofstream out("out.ppm");
    out << "P3\n" << W << ' ' << H << "\n255\n";
    for (int y = 0; y < H; ++y) {
        for (int x = 0; x < W; ++x) {
            // The camera is at 0 and looks along -z. The picture is 2 high and 2 away.
            Vec3 dir{(x + 0.5f - W * 0.5f) * 2 / H, (H * 0.5f - y - 0.5f) * 2 / H, -2};
            dir = dir * (1 / std::sqrt(dot(dir, dir)));
            Vec3 color{0.06f, 0.08f, 0.08f};
            float t;
            if (hitSphere(ball, {0, 0, 0}, dir, INFINITY, t)) {
                Vec3 normal = (dir * t - ball.center) * (1 / ball.radius);
                color = (normal + Vec3{1, 1, 1}) * 0.5f;
            }
            out << int(color.x * 255) << ' ' << int(color.y * 255) << ' ' << int(color.z * 255) << '\n';
        }
    }
}
