#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <vector>

struct Vec3 { float x, y, z; };

// Twice the area of the triangle a, b, p. The sign says on which side of the edge p lies.
static float edge(Vec3 a, Vec3 b, float px, float py) {
    return (px - a.x) * (b.y - a.y) - (py - a.y) * (b.x - a.x);
}

struct Picture {
    int width, height;
    std::vector<uint8_t> rgb;
    std::vector<float> depth;
    Picture(int w, int h) : width(w), height(h), rgb(w * h * 3, 20), depth(w * h, INFINITY) {}
};

void drawTriangle(Picture& pic, Vec3 v0, Vec3 v1, Vec3 v2, uint8_t r, uint8_t g, uint8_t b) {
    float area = edge(v0, v1, v2.x, v2.y);
    if (std::fabs(area) < 1e-6f) return;
    int minX = std::max(0, (int)std::floor(std::min({v0.x, v1.x, v2.x})));
    int maxX = std::min(pic.width - 1, (int)std::ceil(std::max({v0.x, v1.x, v2.x})));
    int minY = std::max(0, (int)std::floor(std::min({v0.y, v1.y, v2.y})));
    int maxY = std::min(pic.height - 1, (int)std::ceil(std::max({v0.y, v1.y, v2.y})));
    for (int y = minY; y <= maxY; ++y) {
        for (int x = minX; x <= maxX; ++x) {
            float w0 = edge(v1, v2, x + 0.5f, y + 0.5f) / area;
            float w1 = edge(v2, v0, x + 0.5f, y + 0.5f) / area;
            float w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            float z = w0 * v0.z + w1 * v1.z + w2 * v2.z;
            int i = y * pic.width + x;
            if (z >= pic.depth[i]) continue;
            pic.depth[i] = z;
            pic.rgb[i * 3] = r; pic.rgb[i * 3 + 1] = g; pic.rgb[i * 3 + 2] = b;
        }
    }
}

int main() {
    Picture pic(320, 240);
    drawTriangle(pic, {40, 210, 5}, {160, 20, 5}, {280, 210, 5}, 255, 90, 78);
    drawTriangle(pic, {20, 60, 8}, {300, 100, 2}, {60, 190, 8}, 110, 231, 216);
    std::ofstream out("out.ppm", std::ios::binary);
    out << "P6\n" << pic.width << ' ' << pic.height << "\n255\n";
    out.write(reinterpret_cast<const char*>(pic.rgb.data()), pic.rgb.size());
}
