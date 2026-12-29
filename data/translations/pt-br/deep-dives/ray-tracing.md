## Por que você não pode testar cada triângulo

Sem nenhuma ajuda, um raio através de uma malha de 100.000 triângulos faz 100.000 testes. Em 1920×1080, com um raio de câmera, um raio de sombra e um raio de rebatida por pixel, há cerca de 6,2 milhões de raios por frame. Isso dá cerca de 620 bilhões de testes de triângulo por frame.

Uma ==hierarquia de volumes envolventes== (BVH, de bounding volume hierarchy) agrupa os triângulos em caixas, e as caixas em caixas maiores. Os lados das caixas seguem os eixos x, y e z, por isso são chamadas de caixas alinhadas aos eixos (AABB, de axis-aligned bounding boxes). Quando um raio erra uma caixa, esse único teste barato descarta todos os triângulos dentro dela. Onde as caixas se sobrepõem, o raio precisa entrar em várias delas. No pior caso, ele ainda testa todos os triângulos.

---

## Os dois testes

### Raio contra caixa

Um slab é o espaço entre dois planos paralelos, e uma caixa é a parte onde três slabs se sobrepõem, um para cada eixo. Para cada slab, descubra onde o raio entra e sai dele, e guarde a parte do raio que fica dentro dos três. Se não sobrar nada, o raio erra a caixa. Um raio paralelo a um slab precisa de um caso próprio, porque zero vezes infinito dá `NaN` (não é um número).

```cpp
struct Vec3 { float x, y, z; };
struct AABB { Vec3 bmin, bmax; };

inline float hitAABB(Vec3 o, Vec3 d, const AABB& box, float tMax) {
    float lo = 0, hi = tMax;
    auto slab = [&](float p, float v, float a, float b) {
        if (v == 0) return p >= a && p <= b;
        float s = (a-p)/v, t = (b-p)/v;
        lo = std::max(lo, std::min(s,t));
        hi = std::min(hi, std::max(s,t));
        return lo <= hi;
    };
    if (!slab(o.x,d.x,box.bmin.x,box.bmax.x) ||
        !slab(o.y,d.y,box.bmin.y,box.bmax.y) ||
        !slab(o.z,d.z,box.bmin.z,box.bmax.z)) return INFINITY;
    return lo < tMax ? lo : INFINITY;
}
```
```plain
Verifica se um raio atinge uma caixa.

1. Uma caixa é o espaço entre três pares de paredes paralelas. Para cada par, descubra quando o raio entra e quando sai.
2. O raio está dentro da caixa enquanto estiver entre os três pares. Então pegue a entrada mais tardia e a saída mais cedo. Se a saída vier primeiro, o raio erra a caixa.
3. Um raio que corre ao longo de um par de paredes nunca as cruza. Para esse par, só importa se o raio começa entre elas.
```

Visite primeiro o filho mais próximo. Um acerto ali encurta o raio, e assim as caixas mais distantes muitas vezes podem ser puladas.

### Raio contra triângulo (Möller–Trumbore)

Este teste encontra a distância `t` ao longo do raio e a posição `(u, v)` dentro do triângulo, as suas coordenadas baricêntricas. Ele precisa apenas dos três vértices, e de nenhum plano calculado antes:

```cpp
bool hitTriangle(Vec3 orig, Vec3 dir, Vec3 v0, Vec3 v1, Vec3 v2, float& tOut, float& uOut, float& vOut) {
    Vec3 e1 = v1 - v0;
    Vec3 e2 = v2 - v0;
    Vec3 p  = cross(dir, e2);
    float det = dot(e1, p);
    if (std::fabs(det) < 1e-7f) return false; // raio paralelo ao triângulo

    float invDet = 1.0f / det;
    Vec3 s = orig - v0;
    float u = dot(s, p) * invDet;
    if (u < 0.0f || u > 1.0f) return false;

    Vec3 q = cross(s, e1);
    float v = dot(dir, q) * invDet;
    if (v < 0.0f || u + v > 1.0f) return false;

    float t = dot(e2, q) * invDet;
    if (t <= 1e-4f || t >= tOut) return false; // atrás da origem ou mais longe que o melhor acerto

    tOut = t; uOut = u; vOut = v;
    return true;
}
```
```plain
Verifica se um raio atinge um triângulo, e onde.

1. Um raio que corre ao longo do triângulo não pode acertá-lo.
2. Descubra a que distância ao longo do primeiro lado o raio passa. Se isso estiver fora, pare.
3. Faça o mesmo para o segundo lado. Se os dois juntos passarem do terceiro lado, pare também.
4. Então calcule a distância. Um acerto atrás do início do raio, ou mais longe do que um já encontrado, não conta.
```

---

## Onde dividir as caixas

Um construtor simples ordena os triângulos pelo eixo mais longo e põe metade deles em cada caixa. Isso funciona mal em cenas reais, onde um triângulo enorme de chão fica ao lado de 2.000 triângulos minúsculos de grama. As duas caixas podem ficar enormes e se sobrepor, e então um raio precisa entrar nas duas.

A ==heurística de área de superfície== (SAH, de surface area heuristic) estima o custo de uma divisão. Quando um raio atinge a caixa pai `P`, a chance de ele também atingir a caixa filha `L` ou `R` é a área de superfície dessa filha dividida pela área de superfície do pai:

```text
Cost(split) = C_trav + (Area(L) / Area(P)) * Count(L) * C_tri
                     + (Area(R) / Area(P)) * Count(R) * C_tri
```

`C_trav` é o custo de um passo para baixo na árvore, e `C_tri` o custo de um teste de triângulo.

Testar uma divisão em cada triângulo leva tempo `O(N log N)`, porque os triângulos precisam ser ordenados. A maioria dos construtores usa bins. Eles dividem cada eixo em 8 a 16 bins e colocam o centro de cada triângulo em um deles. Com 16 bins há 15 pontos de divisão em cada eixo, então `3 × 15 = 45` candidatos no total. Uma varredura pelos bins da esquerda e outra pela direita dão o custo de todos eles em tempo `O(N)`. Escolha a divisão mais barata e compare-a com o custo de não dividir nada, o que resulta em uma folha.

---

## Percorrendo a árvore com uma pilha

GPUs lidam mal com recursão, então o código mantém uma pequena pilha própria: de 32 a 64 números de nó (`uint32_t`) em registradores ou memória local. Quando um raio atinge os dois filhos, ele coloca o distante na pilha e continua com o próximo:

```cpp
bool traceBVH(const BVH& bvh, Vec3 orig, Vec3 dir, float& tBest, int& hitTri) {
    // Comece com uma BVH não vazia, irmãos adjacentes e tBest definido como o limite do raio.
    hitTri = -1;
    // O construtor precisa limitar a profundidade em 64, ou fornecer armazenamento para overflow.
    uint32_t stack[64];
    int sp = 0;
    uint32_t nodeIdx = 0; // raiz

    while (true) {
        const BVHNode& node = bvh.nodes[nodeIdx];
        if (node.triCount > 0) { // folha
            for (uint32_t i = 0; i < node.triCount; ++i) {
                int tri = bvh.triIndices[node.firstTri + i];
                float u, v;
                if (hitTriangle(orig, dir, triV0(tri), triV1(tri), triV2(tri), tBest, u, v)) {
                    hitTri = tri;
                }
            }
            if (sp == 0) break;
            nodeIdx = stack[--sp];
            continue;
        }

        uint32_t left = node.leftChild, right = left + 1;
        float distL = hitAABB(orig, dir, bvh.nodes[left].box,  tBest);
        float distR = hitAABB(orig, dir, bvh.nodes[right].box, tBest);

        // Troca para que o esquerdo seja sempre o filho mais próximo
        if (distL > distR) { std::swap(distL, distR); std::swap(left, right); }

        if (distL == INFINITY) {
            if (sp == 0) break;
            nodeIdx = stack[--sp];
        } else {
            nodeIdx = left;
            if (distR < INFINITY) stack[sp++] = right; // guarda o filho distante para depois
        }
    }
    return hitTri >= 0;
}
```
```plain
Encontra a primeira coisa que um raio atinge, sem testar cada triângulo. Os triângulos são agrupados em caixas, e as caixas em caixas maiores.

1. Comece com a caixa que contém tudo.
2. Se uma caixa contém duas menores, teste as duas. Entre na mais próxima, e anote a outra para depois.
3. Se uma caixa contém triângulos, teste-os, e guarde o acerto mais próximo.
4. Depois pegue a próxima caixa das anotações. Tudo o que estiver mais longe que o melhor acerto é pulado.
```

---

## Cenas que se movem

O hardware de ray tracing é programado por DXR, Vulkan Ray Tracing ou Metal, e todos eles usam duas camadas de árvores:

- O nível de baixo (BLAS, de bottom-level acceleration structure) tem uma BVH por malha, no espaço próprio da malha. É construído uma vez no carregamento, ou reajustado (refit) para personagens que se dobram.
- O nível de cima (TLAS) é uma pequena BVH sobre todas as malhas posicionadas na cena. Atualize ou reconstrua quando alguma delas se mover, e meça esse tempo separadamente.

==Refitting== mantém a árvore e faz cada caixa caber de novo no conteúdo que se moveu, de baixo para cima, em tempo `O(N)`. Isso funciona bem para mudanças pequenas, como a animação de um personagem. Funciona mal quando as peças de uma malha se espalham. As caixas então crescem e se sobrepõem, e os raios ficam mais lentos até você reconstruir a árvore.

## O que dá errado

- Uma superfície que faz sombra em si mesma, conhecida como shadow acne. Um raio de sombra ou de rebatida que começa exatamente no ponto de acerto `P` muitas vezes atinge o mesmo triângulo de novo em `t ≈ 1e-6`. Desloque o início um pouco ao longo da normal geométrica (`P + N * eps`, escalado pela distância em mundos grandes) e verifique `t > 0`.
- Caixas divididas por contagem. Quando props pequenos ficam ao lado de triângulos grandes de chão ou de parede, metades iguais podem dar caixas que se sobrepõem. A SAH evita isso.
- Raios de sombra que procuram por tempo demais. Um raio de sombra não precisa do acerto mais próximo. Ele pode parar no primeiro objeto entre `0` e `distToLight`.
- Nós que não cabem no cache. Um nó de BVH pode ser empacotado em exatamente 32 bytes: `bmin` com 12 B, `leftOrFirst` com 4 B, `bmax` com 12 B e `triCount` com 4 B. Dois deles então preenchem uma linha de cache de 64 bytes, o que reduz o tráfego de memória.
