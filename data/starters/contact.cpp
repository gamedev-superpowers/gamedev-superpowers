#include <algorithm>

struct Body { float x, y, vx, vy, invMass, bounce; }; // invMass is 1 / mass, and 0 for a wall
struct Contact { Body *a, *b; float nx, ny, overlap; }; // (nx, ny) points from a to b, length 1

// Several times per step for every contact: after gravity, before the bodies move.
void fixSpeed(const Contact& c) {
    float invSum = c.a->invMass + c.b->invMass;
    if (invSum == 0) return;
    float speed = (c.b->vx - c.a->vx) * c.nx + (c.b->vy - c.a->vy) * c.ny;
    if (speed > 0) return; // they move apart already

    float push = -(1 + std::min(c.a->bounce, c.b->bounce)) * speed / invSum;
    c.a->vx -= push * c.nx * c.a->invMass; c.a->vy -= push * c.ny * c.a->invMass;
    c.b->vx += push * c.nx * c.b->invMass; c.b->vy += push * c.ny * c.b->invMass;
}

// Once per step for every contact, after the bodies have moved.
void fixOverlap(const Contact& c) {
    float invSum = c.a->invMass + c.b->invMass;
    if (invSum == 0) return;
    // A small overlap stays. Without it, resting bodies would lose contact again and again, and shake.
    float push = std::max(c.overlap - 0.01f, 0.0f) * 0.4f / invSum;
    c.a->x -= push * c.nx * c.a->invMass; c.a->y -= push * c.ny * c.a->invMass;
    c.b->x += push * c.nx * c.b->invMass; c.b->y += push * c.ny * c.b->invMass;
}
