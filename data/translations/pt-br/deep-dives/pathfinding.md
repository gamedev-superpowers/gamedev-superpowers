## Quanto custa um A* de livro

Pegue um mapa de 512×512 células (262.144 no total) dividido em salas, e procure uma rota entre duas células aleatórias. O algoritmo de Dijkstra se espalha em todas as direções e abre cerca de 120.000 células antes de chegar ao destino. No nosso teste, isso levou cerca de 50 ms para uma única unidade.

O A* se inclina em direção ao destino e abriu cerca de 12.000 células nas mesmas rotas. Uma versão de livro em C++, com `std::priority_queue` e `std::unordered_map<Cell, Node>`, ainda levou cerca de 5 ms por busca. Uns dois terços desse tempo não foram a busca em si. Foram para alocar memória para cada célula, para procurar células no hash map e para remover entradas duplicadas da fila. As mesmas buscas nos arrays planos abaixo levaram cerca de 1,7 ms. Se 300 unidades recebem uma ordem ao mesmo tempo, a versão de livro congela o jogo por um segundo e meio.

> [!NOTE] De onde vêm os tempos desta página
> Compilamos o código abaixo (MSVC, `/O2`) e o rodamos em uma thread de um Ryzen 7 5700X. Ele buscou rotas entre células aleatórias que conseguem se alcançar, em mapas de salas de 32 células ligadas por portas, salvo quando o texto diz outra coisa. Confie mais nas proporções do que nos milissegundos, e meça o seu próprio mapa.

Quatro mudanças reduzem esse custo:

1. Uma estimativa que se encaixa na grade.
2. Uma busca que não aloca memória.
3. Uma busca que olha menos lugares.
4. Um campo de direções compartilhado, quando muitas unidades têm o mesmo destino.

---

## Uma estimativa que nunca é alta demais

O A* sempre abre a célula com o menor `f(n) = g(n) + h(n)`. Aqui `g(n)` é o custo exato do caminho do início até `n`. A heurística, `h(n)`, estima o custo que resta de lá até o destino.

Duas propriedades da estimativa decidem se o caminho é o mais curto, e quanto trabalho leva para achá-lo:

1. Ela é ==admissível== quando nunca passa do custo real restante `h*(n)`, escrito `h(n) <= h*(n)`. Então o A* devolve um caminho mais curto.
2. Ela é consistente quando um passo nunca a reduz mais do que o custo desse passo, escrito `h(n) <= cost(n, n') + h(n')`. A primeira vez que uma célula sai do conjunto aberto (as células que esperam para serem abertas), o `g(n)` dela já é o melhor. Você nunca precisa abrir uma célula duas vezes.

Numa grade de oito direções, um passo reto custa `D = 1` e um passo diagonal `D2 = sqrt(2)`, ou `10` e `14` se preferir números inteiros. A distância de Manhattan (`dx + dy`) é alta demais para diagonais, então não é admissível. A distância em linha reta (`sqrt(dx^2 + dy^2)`) fica abaixo do necessário, então a busca abre células extras. A estimativa que é exata em terreno aberto é a distância octil:

```text
dx = |x - goalX|
dy = |y - goalY|
h_octile = D * (dx + dy) + (D2 - 2 * D) * min(dx, dy)
```

> [!TIP] Um pequeno empurrão desempata em terreno aberto
> Em grades abertas, milhares de caminhos têm exatamente o mesmo `f = g + h`. Faça a estimativa um pouco maior, como em `f = g + h * (1.0 + 1e-4)`, e a célula mais próxima do destino ganha o empate. Numa grade 512×512 vazia, isso reduziu as células abertas de cerca de 11.700 para 240. Com 2% das células bloqueadas, reduziu de cerca de 9.000 para 850. Num mapa cheio de salas, economizou só cerca de 3%, porque as paredes já quebram os empates. O preço é que um caminho pode ficar até 0,01% mais longo que o melhor. Nenhum dos nossos 800 caminhos de teste ficou.

---

## Uma busca que não aloca memória

Três mudanças levaram nossas buscas no mapa 512×512 de cerca de 5 ms para cerca de 1,7 ms. Num mapa de 256×256, o mesmo código leva cerca de 0,4 ms. O laço de busca em si não aloca nada:

1. Aloque, antes da primeira busca, um array plano de `Node` com `width * height` entradas. Uma célula ocupa 24 bytes, então 512×512 células precisam de cerca de 6 MB.
2. Não limpe o array entre duas buscas. Mantenha um contador `uint32_t`, `gen`, e aumente-o em um a cada busca. Uma célula cujo `node.gen` difere do contador ainda não foi visitada. Uma única soma reinicia as 262.144 células, enquanto um `memset` teria de zerar 6 MB de memória.
3. Mantenha as células abertas numa min-heap binária, um array que sempre tem o menor valor na frente. Guarde o lugar de cada célula na heap como `heapPos`. Quando a busca acha um caminho mais curto até uma célula que já está aberta, ela sobe essa célula no lugar, o que se chama decrease-key. O `std::priority_queue` não consegue fazer isso, então a versão de livro adiciona a célula uma segunda vez.

```cpp
#include <cmath>
#include <cstdint>
#include <vector>
#include <algorithm>

class GridAStar {
public:
    GridAStar(int width, int height)
        : w(width), h(height), nodes(width * height), heap(width * height) {}

    // Returns the cell indices from start to goal. The search loop allocates nothing.
    bool findPath(const uint8_t* blocked, int startIdx, int goalIdx, std::vector<int>& outPath) {
        outPath.clear();
        if (blocked[startIdx] || blocked[goalIdx]) return false;
        if (startIdx == goalIdx) { outPath.push_back(startIdx); return true; }

        // O(1) reset: only memset on uint32 wraparound (~4 billion searches).
        if (++gen == 0) {
            for (auto& n : nodes) n.gen = 0;
            gen = 1;
        }
        heapSize = 0;

        int gx = goalIdx % w, gy = goalIdx / w;
        auto octile = [&](int idx) -> float {
            float dx = static_cast<float>(std::abs((idx % w) - gx));
            float dy = static_cast<float>(std::abs((idx / w) - gy));
            constexpr float D2_MINUS_2D = 1.41421356f - 2.0f;
            return (dx + dy + D2_MINUS_2D * std::min(dx, dy)) * 1.0001f;
        };

        auto& start = nodes[startIdx];
        start.gen = gen;
        start.g = 0.0f;
        start.f = octile(startIdx);
        start.parent = -1;
        start.closed = 0;
        start.heapPos = -1;
        heapPush(startIdx);

        static constexpr int DX[8] = { 1, -1,  0,  0,  1,  1, -1, -1 };
        static constexpr int DY[8] = { 0,  0,  1, -1,  1, -1,  1, -1 };
        static constexpr float COST[8] = {
            1.0f, 1.0f, 1.0f, 1.0f,
            1.41421356f, 1.41421356f, 1.41421356f, 1.41421356f
        };

        while (heapSize > 0) {
            int cur = heapPop();
            if (cur == goalIdx) {
                for (int c = goalIdx; c != -1; c = nodes[c].parent) outPath.push_back(c);
                std::reverse(outPath.begin(), outPath.end());
                return true;
            }
            nodes[cur].closed = 1;
            int cx = cur % w, cy = cur / w;

            for (int d = 0; d < 8; ++d) {
                int nx = cx + DX[d], ny = cy + DY[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int next = ny * w + nx;
                if (blocked[next]) continue;

                // Prevent diagonal corner-cutting between two touching wall tiles.
                if (d >= 4 && (blocked[cy * w + nx] || blocked[ny * w + cx])) continue;

                auto& nn = nodes[next];
                float newG = nodes[cur].g + COST[d];

                if (nn.gen != gen) {
                    nn.gen = gen;
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    nn.closed = 0;
                    nn.heapPos = -1;
                    heapPush(next);
                } else if (!nn.closed && newG < nn.g) {
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    siftUp(nn.heapPos);
                }
            }
        }
        return false;
    }

private:
    struct Node {
        float    g = 0.0f;
        float    f = 0.0f;
        int32_t  parent = -1;
        int32_t  heapPos = -1;
        uint32_t gen = 0;
        uint8_t  closed = 0;
    };

    int w, h;
    uint32_t gen = 0;
    int heapSize = 0;
    std::vector<Node> nodes;
    std::vector<int>  heap;

    void heapPush(int cell) {
        int pos = heapSize++;
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
        siftUp(pos);
    }

    int heapPop() {
        int top = heap[0];
        nodes[top].heapPos = -1;
        int last = heap[--heapSize];
        if (heapSize > 0) {
            heap[0] = last;
            nodes[last].heapPos = 0;
            siftDown(0);
        }
        return top;
    }

    void siftUp(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (pos > 0) {
            int parentPos = (pos - 1) >> 1;
            int parentCell = heap[parentPos];
            if (nodes[parentCell].f <= f) break;
            heap[pos] = parentCell;
            nodes[parentCell].heapPos = pos;
            pos = parentPos;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }

    void siftDown(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (true) {
            int left = (pos << 1) + 1;
            if (left >= heapSize) break;
            int smallest = left;
            int right = left + 1;
            if (right < heapSize && nodes[heap[right]].f < nodes[heap[left]].f) {
                smallest = right;
            }
            if (f <= nodes[heap[smallest]].f) break;
            heap[pos] = heap[smallest];
            nodes[heap[pos]].heapPos = pos;
            pos = smallest;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }
};
```
```plain
Encontra o caminho mais curto por uma grade com paredes, em oito direções.

1. Mantenha uma lista de quadrados para olhar. Primeiro vem o que tem a menor soma de dois números: o caminho percorrido até ali e uma estimativa do caminho que falta. Assim a busca aponta para o destino.
2. Pegue o primeiro quadrado e olhe os seus oito vizinhos. Pule as paredes, e nunca corte a quina de uma parede.
3. Se este for o caminho mais curto até um vizinho até agora, anote-o, e anote também de onde ele veio.
4. Quando o destino aparecer, siga essas anotações de volta até o início. Isso é o caminho.
5. Toda a memória é reservada antes. Cada busca tem um número, e anotações com um número antigo contam como vazias, então nada precisa ser limpo.
```

---

## Busca por pontos de salto em uma grade

Numa grade aberta onde cada passo custa o mesmo, cinco passos para o leste e depois cinco para o nordeste são exatamente tão longos quanto qualquer mistura dos dois. O A* comum gasta a maior parte do tempo nesses caminhos, que só diferem na ordem dos passos.

A ==jump point search== (JPS; Harabor e Grastien, 2011) nunca coloca na fila as células do meio. A partir da célula atual, ela olha reto numa direção `(dx, dy)` até que uma de três coisas aconteça:

1. Ela bate numa parede ou na borda do mapa, e não devolve nada.
2. Ela alcança o destino, e devolve o destino.
3. Ela alcança uma célula na quina de um obstáculo, onde um caminho mais curto até uma célula vizinha precisa passar por esta. Essa vizinha se chama forçada. A célula da quina é um ponto de salto, e só ela entra na fila.

Quando olha ao longo de uma diagonal `(dx, dy)`, cada passo também olha nas duas direções retas `(dx, 0)` e `(0, dy)`. Se uma delas encontra o destino ou uma vizinha forçada, a célula na diagonal também é um ponto de salto.

Em mapas abertos onde cada passo custa o mesmo, a JPS põe na fila só uma pequena parte das células e ainda devolve um caminho mais curto. Nos testes de Harabor e Grastien, em mapas de Baldur's Gate e Dragon Age, ela terminou de 25 a 30 vezes mais rápido que o A* comum.

> [!WARNING] Cada passo precisa custar o mesmo
> A JPS pula células sem olhar para elas, então erra em terreno com custos diferentes, como estradas a `0.5` e pântanos a `3.0`. Nesses casos, use A* sobre arrays planos, uma busca que planeja primeiro áreas inteiras (`HPA*`), ou uma navigation mesh. As regras do artigo de 2011 também permitem um passo diagonal rente à quina de uma parede. Se você proibir isso, como faz o código acima, precisa da versão das regras de vizinhos forçados feita para esse caso.

---

## Caminhos retos numa navigation mesh

Num nível 3D com vários andares, pontes e paredes curvas, uma grade ocupa muita memória, e as unidades andam em passos de 45°. A maioria dos engines 3D transforma o chão numa navigation mesh. É um conjunto de polígonos convexos (formas sem reentrâncias) que cobre tudo por onde uma unidade pode andar. Recast e Detour são duas bibliotecas para isso.

Numa navigation mesh, o A* tem pouco a fazer, porque um piso aberto que ocuparia milhares de células de grade vira um punhado de polígonos. O resultado é um corredor: uma fileira de polígonos, e as arestas `(left_i, right_i)` entre eles que a unidade precisa atravessar. Essa aresta se chama portal. Uma linha pelos centros dos polígonos faria zigue-zague.

Para esticar o caminho, como uma corda pelo corredor, rode o algoritmo do funil que Mikko Mononen publicou como Simple Stupid Funnel Algorithm. Ele fica num ponto, o ápice, que no início é o começo do caminho. A partir daí mantém um limite esquerdo e um direito, que cada novo portal pode estreitar. Quando um limite cruza o outro, o caminho precisa dobrar naquela quina, que vira o novo ápice:

```text
                portalLeft[i]
               /
    apex ─────/─────── (o funil estreita enquanto o novo left/right ficar dentro)
              \
               \
                portalRight[i]

  Se newRight passa por cima de portalLeft:
    -> emite portalLeft como uma quina do caminho
    -> move apex = portalLeft, recomeça o funil a partir de leftIndex
```

O resultado é o caminho mais curto dentro desse corredor. Conferimos o código abaixo contra uma busca de força bruta em 20.000 corredores aleatórios, e todos os comprimentos bateram. Ele costuma fazer uma passada pelos portais, mais um recomeço a partir de cada quina que acrescenta. Quando dois portais dividem uma quina, o caminho pode ter essa quina duas vezes, então pule um ponto igual ao anterior.

Confira a direção dos seus eixos antes de usar o código. `triArea2(a, b, c) <= 0` significa que `c` fica à direita da linha de `a` até `b`, ou sobre ela, quando X aponta para a direita e Y para cima. Se Y aponta para baixo, como numa tela, troque `left` e `right` ao preencher os portais.

```cpp
#include <vector>
#include <cmath>

struct Vec2 { float x, y; };
struct Portal { Vec2 left, right; };

inline float triArea2(Vec2 a, Vec2 b, Vec2 c) {
    return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
}

inline bool vequal(Vec2 a, Vec2 b) {
    float dx = a.x - b.x, dy = a.y - b.y;
    return (dx * dx + dy * dy) < 1e-10f;
}

// Portals must include {start, start} as portals[0] and {goal, goal} as portals.back().
// Left/right are ordered looking forward from start toward goal (+X right, +Y up).
std::vector<Vec2> stringPull(const std::vector<Portal>& portals) {
    std::vector<Vec2> path;
    if (portals.empty()) return path;

    Vec2 apex        = portals[0].left;
    Vec2 portalLeft  = portals[0].left;
    Vec2 portalRight = portals[0].right;
    int  apexIdx = 0, leftIdx = 0, rightIdx = 0;

    path.push_back(apex);

    for (int i = 1; i < static_cast<int>(portals.size()); ++i) {
        Vec2 left  = portals[i].left;
        Vec2 right = portals[i].right;

        // 1. Try tightening the right side of the funnel (triArea2 >= 0 means tighter/inward).
        if (triArea2(apex, portalRight, right) >= 0.0f) {
            if (vequal(apex, portalRight) || triArea2(apex, portalLeft, right) < 0.0f) {
                portalRight = right;
                rightIdx = i;
            } else {
                // Right crossed over left, so portalLeft is a corner of the path.
                path.push_back(portalLeft);
                apex = portalLeft;
                apexIdx = leftIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx; // Restart scan from the corner portal
                continue;
            }
        }

        // 2. Try tightening the left side of the funnel (triArea2 <= 0 means tighter/inward).
        if (triArea2(apex, portalLeft, left) <= 0.0f) {
            if (vequal(apex, portalLeft) || triArea2(apex, portalRight, left) > 0.0f) {
                portalLeft = left;
                leftIdx = i;
            } else {
                // Left crossed over right, so portalRight is a corner of the path.
                path.push_back(portalRight);
                apex = portalRight;
                apexIdx = rightIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx;
                continue;
            }
        }
    }

    if (!vequal(path.back(), portals.back().left)) {
        path.push_back(portals.back().left);
    }
    return path;
}
```
```plain
Puxa um caminho até ficar esticado, como uma corda por uma fileira de portas.

1. A busca devolveu uma fileira de portas do início até o destino. Cada uma tem um batente esquerdo e um direito.
2. Fique no início e olhe pela próxima porta. A vista entre os batentes é um funil. Cada porta atrás dele pode deixar o funil mais estreito, mas nunca mais largo.
3. Se uma porta fica totalmente de um lado do funil, a corda precisa dobrar em volta de um batente. Esse batente é uma quina do caminho, e tudo recomeça dali.
4. No fim, acrescente o destino.
```

---

## Um campo de fluxo para muitas unidades

Quando 500 zumbis perseguem o jogador, ou 400 tanques dirigem até o mesmo portão, uma busca A* separada para cada um faz quase o mesmo trabalho centenas de vezes.

Um ==campo de fluxo== inverte a busca:

1. Rode uma busca de Dijkstra para trás, do destino por toda a grade. Em `dist[cell]`, guarde quanto custa ir daquela célula até o destino. Isso acontece uma vez, não importa quantas unidades existam.
2. Para cada célula, guarde uma seta `flow[cell]` que aponta para o vizinho com o menor `dist`. Para uma direção mais suave, use a inclinação de `dist`: `(dist[x-1,y] - dist[x+1,y], dist[x,y-1] - dist[x,y+1])`.
3. Cada unidade lê `flow[agentCell]`, que é uma única consulta em array.

### Quantas unidades são necessárias

Seja `C_astar` o custo médio de uma busca A* sobre arrays planos num mapa de 256×256, cerca de 0,4 ms nas nossas salas. Seja `C_ff` o custo de um campo de fluxo para o mapa inteiro. É o Dijkstra com heap binária sobre 65.536 células, mais as setas, cerca de 5 ms. Ler uma seta custa quase nada:

```text
Custo total A*(N)     = N * C_astar = N * 0.4 ms
Custo total FlowField(N) = C_ff     = 5 ms

Ponto de equilíbrio N* = C_ff / C_astar = 5 / 0.4 ≈ 13 agentes compartilhando um destino
```

| Unidades com um destino (grade 256×256) | A* para cada unidade | Um campo de fluxo compartilhado | Mais rápido |
| --- | --- | --- | --- |
| 5 | 2 ms | 5 ms | A*, 2,5 vezes mais rápido |
| 13 | 5 ms | 5 ms | Quase igual |
| 100 | 40 ms | 5 ms | O campo, 8 vezes mais rápido |
| 500 | 200 ms | 5 ms | O campo, 40 vezes mais rápido |

A 60 quadros por segundo, um frame dura 16,7 ms, então 100 buscas separadas levam mais de dois frames inteiros.

O ponto de equilíbrio muda com o mapa. Numa grade 256×256 vazia, uma busca A* levou só 0,02 ms, então o campo precisaria de cerca de 250 unidades para se pagar. Se todo passo custa o mesmo, uma busca em largura simples em quatro direções constrói o campo em cerca de 1 ms, e três unidades bastam.

Um campo de 256×256 células guarda `int8_t dx, dy`, 2 bytes por célula, o que dá 128 KB. Os campos dos últimos 16 destinos cabem em 2 MB.

---

## O que dá errado

- Diagonais que cortam quinas. Antes de um passo para `(cx + 1, cy + 1)`, teste sempre as duas células ao lado da diagonal, `(cx + 1, cy)` e `(cx, cy + 1)`. Se você permitir o passo com uma delas bloqueada, as unidades atravessam a quina de uma parede, e até entre duas paredes que se encostam.
- Esquerda e direita trocadas num portal. Um único portal trocado inverte o sinal do teste `triArea2`, e a unidade volta para a parede ou erra a porta. Teste cada portal ao montar a lista, a partir do centro do polígono que a unidade deixa: `triArea2(center, right, left) >= 0`.
- Um peso na estimativa que ninguém escolheu de propósito, como `h * 2.0`. O A* então abre menos células, mas um caminho pode custar até o dobro do melhor, e as unidades fazem desvios estranhos em volta de paredes em U. Use um peso só onde um caminho mais longo for aceitável.
- Um campo de fluxo reconstruído a cada frame. Quando o jogador anda 20 cm, o destino quase sempre continua na mesma célula, e o campo continua igual. Reconstrua quando o destino entrar em outra célula, ou 5 a 10 vezes por segundo. Acrescente direção local, para que as unidades não atrapalhem umas às outras.
