## Por que testar cada par deixa de funcionar

Compare cada objeto com todos os outros (`for i in 0..N: for j in i+1..N`), e você obtém `N · (N - 1) / 2` pares. Esse número cresce com o quadrado de `N`, o que se escreve `O(N²)`. Em um frame de `16.67 ms`, fica assim:

- `N = 50` objetos: `1,225` checagens de distância em 9 µs, mais rápido do que montar qualquer estrutura.
- `N = 500` objetos: `124,750` checagens em 0,45 ms. Isso ainda funciona.
- `N = 5,000` objetos: `12,497,500` checagens em 26 ms. A 60 fps, só elas já levam mais que o frame.
- `N = 50,000` objetos: `1.25 billion` checagens, cem vezes mais de novo.

Estes tempos foram medidos em JavaScript com Node 24, em um núcleo de um Ryzen 7 5700X. C++ é mais rápido, mas o tempo cresce do mesmo jeito.

==Particionamento espacial== tira os pares que estão longe um do outro antes de o jogo olhar qualquer forma exata. Duas coisas podem dar errado. A estrutura pode não combinar com a forma como os objetos estão espalhados. Ou então cada célula tem uma lista própria, e o programa gasta o tempo alocando memória e esperando por ela.

---

## Qual estrutura serve a qual jogo

As estruturas diferem em três coisas: quanto custa mantê-las atualizadas, como lidam com objetos de tamanhos diferentes, e quão bem seus dados cabem no cache. O cache é a memória pequena e rápida dentro da CPU.

```text
  1. Spatial Hash Grid       2. Quadtree / Octree       3. Dynamic BVH (AABB Tree)
  ┌───┬───┬───┬───┐          ┌───────┬───┬───┐          ┌─────────┐
  │• •│   │ • │   │          │   •   │•  │   │          │ [•  •]  │   ┌───────┐
  ├───┼───┼───┼───┤          │       ├───┼───┤          └─────────┘   │ [• •] │
  │   │• •│   │ • │          ├───────┴───┴───┤            ┌──────┐    └───────┘
  └───┴───┴───┴───┘          │   •       •   │            │  [•] │
  Tamanho de célula uniforme.  Divide o espaço; objetos        Envolve os objetos de perto;
  Busca O(1), ZERO árvores.    na linha central ficam partidos!  cada objeto em 1 folha!
```

Uma AABB (axis-aligned bounding box) é uma caixa em pé em volta de um objeto, e não gira com ele. Uma ==BVH== (bounding volume hierarchy) é uma árvore dessas caixas.

| Estrutura | Reconstrução ou atualização | Busca perto de um ponto ou ao longo de um raio | Objetos enormes e minúsculos juntos | Bom para |
| --- | --- | --- | --- | --- |
| Array simples, todos os pares | Nenhuma | `O(N)` | Sim | Até algumas centenas de objetos |
| Grade de hash espacial | `O(N)` | `O(1)` para uma área pequena, ruim para raios longos | Não, um objeto gigante ocupa muitas células | Objetos de um tamanho só: bandos, balas, multidões, partículas de fluido |
| Sweep and prune (SAP) | `O(N)` quando os objetos se movem pouco, `O(N log N)` quando pulam de um lado para outro | Acha todos os pares depressa, fraco para um ponto só | Em parte | Objetos que se movem pouco por passo, exceto em pilhas altas |
| Quadtree ou octree | `O(N log N)` | `O(log N)` | Em parte, por causa de objetos na borda | Partes de um terreno 2D, mundos de voxel com muito espaço vazio |
| BVH (árvore AABB) | `O(N log N)` para construir, `O(log N)` por atualização | `O(log N)`, a melhor para raios | Sim | Motores de física e ray tracing (Box2D, Jolt, Bullet) |

Quadtrees e octrees têm um ponto fraco. Um objeto que está sobre a linha em que a primeira célula é dividida `(x = 0)` não cabe em nenhuma das células menores. Ele fica na raiz da árvore, e toda busca no mundo inteiro precisa testá-lo. Uma BVH divide os objetos e deixa o espaço em paz, então cada objeto fica em exatamente uma folha, onde quer que esteja.

---

## Uma grade de hash que não aloca memória por frame

Uma grade sobre um mundo grande tem células demais para guardá-las todas. Um ==hash espacial== transforma as coordenadas de uma célula em um número, e esse número é o lugar dela em uma tabela de tamanho fixo. Esse lugar se chama bucket.

Quando todos os objetos têm quase o mesmo tamanho, como balas, partículas ou pessoas em uma multidão, a versão abaixo é difícil de superar. Ela conta os objetos de cada bucket e depois os escreve em um único array, bucket após bucket (um counting sort). Não se aloca nada, não há ponteiros para seguir, e a memória é lida em ordem:

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 { float x, y, z; };

// Grade de hash espacial, reconstruída a cada frame com um counting sort e um único array plano.
// De 1,4 a 5 vezes mais rápida que um map com uma lista por célula no teste abaixo.
class FlatSpatialHash {
public:
    FlatSpatialHash(float cellSize, uint32_t tableSizePow2)
        : invCellSize_(1.0f / cellSize),
          tableMask_(tableSizePow2 - 1),
          cellStart_(tableSizePow2 + 1, 0),
          cellCursor_(tableSizePow2, 0) {}

    // Reconstrução em O(N), sem alocações no heap depois que a capacidade é reservada.
    void build(const std::vector<Vec3>& positions) {
        const uint32_t n = static_cast<uint32_t>(positions.size());
        itemHashes_.resize(n);
        sortedIndices_.resize(n);
        std::fill(cellStart_.begin(), cellStart_.end(), 0u);

        // Passo 1: aplica o hash a cada entidade e conta os itens por bucket.
        for (uint32_t i = 0; i < n; ++i) {
            uint32_t h = hashPos(positions[i]);
            itemHashes_[i] = h;
            ++cellStart_[h];
        }

        // Passo 2: a soma prefixa exclusiva transforma as contagens em deslocamentos iniciais.
        uint32_t running = 0;
        for (uint32_t b = 0; b <= tableMask_; ++b) {
            uint32_t count = cellStart_[b];
            cellStart_[b] = running;
            cellCursor_[b] = running;
            running += count;
        }
        cellStart_[tableMask_ + 1] = running; // Deslocamento final sentinela

        // Passo 3: espalha os índices das entidades em fatias contíguas por bucket.
        for (uint32_t i = 0; i < n; ++i) {
            uint32_t h = itemHashes_[i];
            sortedIndices_[cellCursor_[h]++] = i;
        }
    }

    // Visita todos os itens dentro da esfera (centro, raio). Verifica a distância exata.
    template <typename Callback>
    void queryRadius(const std::vector<Vec3>& positions, Vec3 center, float radius, Callback&& fn) const {
        const float r2 = radius * radius;
        const int minX = cellCoord(center.x - radius);
        const int maxX = cellCoord(center.x + radius);
        const int minY = cellCoord(center.y - radius);
        const int maxY = cellCoord(center.y + radius);
        const int minZ = cellCoord(center.z - radius);
        const int maxZ = cellCoord(center.z + radius);

        for (int z = minZ; z <= maxZ; ++z) {
            for (int y = minY; y <= maxY; ++y) {
                for (int x = minX; x <= maxX; ++x) {
                    uint32_t b = hashCell(x, y, z);
                    uint32_t begin = cellStart_[b];
                    uint32_t end   = cellStart_[b + 1];
                    for (uint32_t k = begin; k < end; ++k) {
                        uint32_t idx = sortedIndices_[k];
                        Vec3 p = positions[idx];
                        float dx = p.x - center.x;
                        float dy = p.y - center.y;
                        float dz = p.z - center.z;
                        if (dx * dx + dy * dy + dz * dz > r2) continue;
                        // Duas células desta consulta podem dividir um bucket. Pegue cada item
                        // só da sua própria célula, senão ele seria reportado duas vezes.
                        if (cellCoord(p.x) != x || cellCoord(p.y) != y || cellCoord(p.z) != z) continue;
                        fn(idx);
                    }
                }
            }
        }
    }

private:
    int cellCoord(float v) const { return static_cast<int>(std::floor(v * invCellSize_)); }

    // Hash espacial com primos grandes, de Teschner et al. (2003).
    uint32_t hashCell(int x, int y, int z) const {
        uint32_t h = (static_cast<uint32_t>(x) * 73856093u)
                   ^ (static_cast<uint32_t>(y) * 19349663u)
                   ^ (static_cast<uint32_t>(z) * 83492791u);
        return h & tableMask_;
    }

    uint32_t hashPos(Vec3 p) const {
        return hashCell(cellCoord(p.x), cellCoord(p.y), cellCoord(p.z));
    }

    float invCellSize_;
    uint32_t tableMask_;
    std::vector<uint32_t> cellStart_;     // Tamanho = tableSize + 1
    std::vector<uint32_t> cellCursor_;    // Cursores de escrita temporários
    std::vector<uint32_t> itemHashes_;    // Hashes em cache, para não aplicar o hash de novo no Passo 3
    std::vector<uint32_t> sortedIndices_; // Índices contíguos agrupados por bucket
};
```
```plain
Acha tudo perto de um ponto sem olhar para tudo. O mundo é cortado em cubos, e cada coisa vai para a prateleira do seu cubo.

1. Descubra a prateleira de cada coisa pela posição dela, e conte quantas coisas cada prateleira recebe.
2. Essas contagens dizem onde começa cada prateleira em uma única fila longa.
3. Coloque cada coisa no seu lugar da fila. Tudo isso acontece de novo a cada frame.
4. Para buscar, visite só os cubos que a área da busca toca. Verifique a distância exata até o que está lá.
5. Vários cubos podem dividir uma prateleira. Então uma coisa só conta quando você a encontra no próprio cubo. Do contrário, ela poderia ser achada duas vezes.
```

Uma cena com tamanhos muito diferentes, como um dragão de `50 m` ao lado de moedas de `0.1 m`, precisa de uma BVH no lugar, e raios longos também. Uma CPU sempre carrega uma linha de cache inteira de 64 bytes. Com nós de 32 bytes, ela obtém dois deles em uma leitura:

```cpp
struct alignas(32) BVHNode {
    float minX, minY, minZ;
    uint32_t leftOrFirst;   // filho esquerdo se primCount é 0, senão o primeiro primitivo
    float maxX, maxY, maxZ;
    uint32_t primCount;     // 0 = nó interno, e o filho direito é leftOrFirst + 1
};
static_assert(sizeof(BVHNode) == 32, "Pack 2 BVH nodes per 64-byte cache line");
```
```plain
Uma caixa da árvore ocupa 32 bytes. Um processador carrega a memória em pedaços de 64 bytes, então ele obtém duas caixas de uma vez. Um número faz duas tarefas para economizar espaço: numa caixa que guarda objetos, ele diz onde eles começam, e numa caixa que guarda caixas, ele diz onde estão essas caixas.
```

O filho direito sempre vem logo depois do esquerdo (`right = left + 1`), então um índice basta para os dois. Eles só dividem uma linha de cache se cada par começar em um limite de 64 bytes. Alinhe o array a 64 bytes e deixe vazio o slot depois da raiz.

---

## Tempos medidos

Cada objeto procura seus vizinhos dentro de um raio de 1, cerca de 7 deles, em células de 2. Mesma máquina de cima, o melhor de várias execuções:

| Objetos | Todos os pares | Map com uma lista por célula | `FlatSpatialHash` | Só a reconstrução |
| --- | --- | --- | --- | --- |
| 50 | 0.009 ms | 0.073 ms | 0.015 ms | 0.001 ms |
| 500 | 0.45 ms | 0.62 ms | 0.44 ms | 0.007 ms |
| 1,000 | 1.0 ms | 1.4 ms | 0.69 ms | 0.012 ms |
| 5,000 | 26 ms | 7.2 ms | 4.7 ms | 0.09 ms |
| 10,000 | 108 ms | 26 ms | 17 ms | 0.2 ms |

A reconstrução é a parte barata, então reconstrua a grade do zero a cada passo.

- Tamanho da célula: comece com `cellSize ≈ 2 × queryRadius` (ou `2 × maxEntityDiameter`). Uma busca então toca no máximo `2³ = 8` células. Com células com metade da largura do raio, sobe para `5³ = 125`. Com células bem maiores, cada bucket guarda muitos objetos longe demais para importar.
- Conjuntos pequenos: para algumas dezenas de caixas, como um cômodo ou uma camada da interface, um laço simples sobre um array é mais rápido que uma árvore. Percorrer uma árvore significa ler de lugares espalhados pela memória, e desvios que a CPU não consegue prever.

> [!TIP] Quando duas células dividem um bucket
> Duas células distantes às vezes recebem o mesmo número e caem no mesmo bucket. A checagem de distância descarta os objetos que estão longe. Ela não ajuda quando as duas células pertencem à mesma busca: o objeto está realmente perto, e seria reportado duas vezes. A checagem de célula em `queryRadius` impede isso. Uma tabela com duas a quatro vezes mais buckets do que objetos mantém essas colisões raras.

---

## Erros comuns, e quando não particionar

- Colocar um objeto gigante em uma grade fina. Um volume de gatilho de `100 m` em uma grade de `1 m` escreve `100 × 100 × 100 = 1,000,000` entradas, e o jogo trava. Mantenha volumes muito grandes em uma lista curta própria e teste-os sempre.
- Escrever `int(x / cellSize)` no lugar de `std::floor`. O C++ então arredonda em direção a zero, então `[-cellSize, 0)` e `[0, +cellSize)` viram ambos a célula `0`. Nos eixos do mundo, essa célula guarda o dobro de objetos das outras.
- Ordenar pelo eixo errado no sweep and prune. Se você ordena por `X`, todos os objetos de uma torre se sobrepõem, e você volta a `O(N²)`. A cada frame, escolha o eixo em que os objetos estão mais espalhados.
- Só esticar as caixas de uma BVH. Quando corpos se movem pelo mapa, as caixas acima deles crescem até que cada nó cubra o nível inteiro. Use caixas com margem (fat AABBs) e rotacione partes da árvore conforme avança. Ou mantenha objetos estáticos e em movimento em duas árvores e reconstrua cada uma quando precisar (uma BVH de dois níveis).
- Particionar quando há pouco o que buscar. Uma octree ou BVH não vale a pena para `20` inimigos, `30` hitboxes na interface ou `16` jogadores em um shooter de arena. Um `std::vector<AABB>` simples cabe no cache L1, o mais rápido da CPU. Um laço sobre ele leva microssegundos, e não há nada para manter.
