## Por que ordenar paredes pela distância falha

Antes que as placas de vídeo tivessem um buffer de profundidade, o processador precisava descobrir qual parede esconde qual.

O jeito mais simples é o ==algoritmo do pintor==. Ordene as paredes pela distância até os seus pontos médios e desenhe da mais distante para a mais próxima, para que as paredes próximas cubram as distantes. Ele falha de duas formas:

1. Uma parede longa derruba a ordenação. O seu ponto médio pode estar a 20 metros, enquanto uma das pontas passa bem na frente de um pilar a 5 metros. A parede conta como a mais distante das duas, então é pintada primeiro, e o pilar é pintado por cima da parede que deveria escondê-lo.
2. Boa parte da pintura é desperdiçada. O DOOM desenhava 320×200 pixels num processador 486 em 1993, ou seja, 64.000 pixels. Com quatro camadas de paredes uma atrás da outra, o algoritmo do pintor escreve 256.000 pixels texturizados para preencher esses 64.000.

Uma ==binary space partition==, ou árvore BSP, resolve as duas coisas fazendo a ordenação antes de o jogo ser lançado.

---

## Cortando o espaço ao meio

Toda linha de um mapa plano, e todo plano em 3D, corta o espaço em duas metades. O sinal de um produto escalar diz em qual metade um ponto está:

```text
                Frente:  dot(n, p) - d > 0
      ─────────────────────────────────────────  plano (n, d)
                Trás:    dot(n, p) - d < 0
```

Escolha uma parede como divisor. O plano em que ela está divide o nível, e cada outra parede é comparada com ele:

- Uma parede inteiramente na frente vai para a subárvore `front`.
- Uma parede inteiramente atrás vai para a subárvore `back`.
- Uma parede que cruza o plano é cortada em duas nesse ponto, e cada pedaço vai para o seu lado.

Repita isso em cada metade. As áreas que sobram no final são as folhas da árvore. Cada folha é convexa, então nenhuma parede dentro dela consegue esconder outra.

Quando o jogo roda, a árvore dá a ordem para qualquer posição da câmera `cam`. Em cada nó, avalie `side = dot(node.n, cam) - node.d` para ver de que lado a câmera está:

- Tudo na subárvore próxima fica na frente de tudo na subárvore distante, ao longo de todo raio que sai de `cam`.
- Visite a subárvore próxima, depois as paredes que estão no próprio plano, depois a subárvore distante, e você obtém cada parede em ordem exata, da frente para trás. Nada é ordenado enquanto o jogo roda, e nenhum buffer de profundidade é necessário.

---

## Construindo a árvore offline

Um divisor ruim multiplica as paredes. Se a linha dele passa pelo meio do mapa, cada parede que ela cruza é cortada em duas, e os divisores seguintes cortam os pedaços de novo.

Por isso, compiladores de mapa como `bsp` e `qbsp` dão uma nota a cada candidato, e um corte custa muito mais do que uma árvore desequilibrada:

```cpp
struct Vec2 { float x, y; };
struct Seg  { Vec2 a, b; int id; };

static constexpr float EPS = 1e-4f;

// Distância com sinal do ponto p até a linha orientada a -> b.
float sideOf(const Seg& plane, Vec2 p) {
    float dx = plane.b.x - plane.a.x;
    float dy = plane.b.y - plane.a.y;
    float cross = dx * (p.y - plane.a.y) - dy * (p.x - plane.a.x);
    return cross / std::sqrt(dx * dx + dy * dy); // sem isso, EPS dependeria do comprimento da parede
}

int chooseSplitter(const std::vector<Seg>& segs) {
    int bestIdx = 0;
    int bestScore = INT_MAX;

    for (int i = 0; i < (int)segs.size(); ++i) {
        int front = 0, back = 0, splits = 0;
        for (int j = 0; j < (int)segs.size(); ++j) {
            if (i == j) continue;
            float sa = sideOf(segs[i], segs[j].a);
            float sb = sideOf(segs[i], segs[j].b);
            if (sa > EPS && sb > EPS)       ++front;
            else if (sa < -EPS && sb < -EPS) ++back;
            else if ((sa > EPS && sb < -EPS) || (sa < -EPS && sb > EPS)) ++splits;
        }
        // Cortes criam geometria permanente; o desequilíbrio só acrescenta alguns saltos de ponteiro.
        int score = splits * 8 + std::abs(front - back);
        if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
        }
    }
    return bestIdx;
}
```
```plain
Escolhe a parede que divide o nível em dois. Uma parede cuja linha corta outras paredes é uma escolha ruim, porque cada uma delas precisa ser partida em dois pedaços.

1. Pegue uma parede de cada vez, e imagine que ela continua para sempre nas duas direções.
2. Conte quantas outras paredes ficam na frente dessa linha, quantas ficam atrás e quantas ela cortaria.
3. Dê 8 pontos por cada corte, e 1 ponto para cada parede que um lado tem a mais que o outro. Um corte vale mais, porque acrescenta uma parede para sempre.
4. Vence a parede com menos pontos.
```

> [!NOTE] Use a mesma tolerância em todo lugar
> Toda chamada de `classify` e de `split` precisa usar a mesma tolerância, `[-EPS, +EPS]`. Se uma passada classifica um canto que quase encosta no plano como `FRONT` e a seguinte como `ON_PLANE`, abrem frestas finas entre as paredes, ou o jogo desenha as salas erradas. No DOOM, essas frestas ficaram conhecidas como "slime trails".

---

## Percorrendo a árvore do mais perto ao mais longe

Desenhar da frente para trás tem uma segunda vantagem: dá para parar cedo. O algoritmo do pintor não consegue, porque as paredes mais próximas vêm por último.

O DOOM mantinha uma lista das colunas da tela que já estavam cobertas por uma parede, chamada `solidsegs` (em `r_bsp.c`). Funciona assim:

1. Antes de entrar no lado distante de um nó, projete a caixa em volta desse lado nas colunas da tela `[x0, x1]`.
2. Se todas essas colunas já estiverem cobertas, pule a subárvore inteira (`R_CheckBBox`).
3. Para desenhar uma parede sólida, recorte-a contra `solidsegs`, desenhe só as colunas que ainda estão livres, e acrescente-as à lista.
4. Quando todas as colunas de 0 até `screenWidth - 1` estiverem cobertas, pare.

```cpp
void renderBSP(const BSPNode* node, const Camera& cam, SolidSegs& occ) {
    if (!node || occ.isScreenFull()) return;

    const bool camInFront = sideOf(node->splitter, cam.pos) >= 0.0f;
    const BSPNode* nearChild = camInFront ? node->front : node->back;
    const BSPNode* farChild  = camInFront ? node->back  : node->front;

    // 1. Visite sempre o lado próximo primeiro: ele enche a tela de oclusores.
    renderBSP(nearChild, cam, occ);
    if (occ.isScreenFull()) return;

    // 2. Desenhe as paredes que estão sobre este plano divisor, recortadas nas colunas livres.
    for (const Seg& wall : node->onPlane) {
        drawWallClipped(wall, cam, occ);
    }

    // 3. Só desça ao lado distante se a caixa dele espiar além das paredes existentes.
    if (farChild && occ.isBoxVisible(farChild->bbox, cam)) {
        renderBSP(farChild, cam, occ);
    }
}
```
```plain
Desenha um nível do mais perto ao mais longe, e para quando nada mais pode ser visto.

1. Cada parede da árvore divide o nível em duas metades. Descubra em qual metade o jogador está, e desenhe essa primeiro.
2. Depois desenhe as paredes sobre a linha divisória, mas só nas colunas da tela que ainda estão vazias.
3. Vá para a metade distante só se uma parte dela ainda puder ser vista além das paredes já desenhadas.
4. Quando a tela inteira estiver coberta, pare. Todo o resto está escondido.
```

Cada pixel de uma parede sólida é escrito no máximo uma vez, e nenhuma memória vai para um buffer de profundidade.

---

## Por que as engines passaram de BSPs para BVHs

O Quake (1996) levou as árvores BSP para o 3D completo. Cada folha ganhou um potentially visible set (PVS), uma lista feita de antemão das folhas que podem ser vistas a partir dela. Jogadores e monstros colidiam com árvores extras em que cada parede era mais grossa pelo tamanho do corpo. A engine Source e as primeiras versões da Unreal mantinham os brushes BSP, blocos convexos simples, para as paredes de um nível.

Depois mudaram o hardware e os níveis:

| Fator | 1993–1999 (DOOM, Quake) | GPUs desde cerca de 2005 |
| --- | --- | --- |
| Teste de profundidade | Nenhum para paredes. O Quake testava só os seus modelos e partículas | Buffer de profundidade em hardware, com rejeição antecipada (Hi-Z) |
| Geometria do mundo | 500–5.000 paredes ou brushes planos | Milhões de triângulos esculpidos |
| Partes móveis | Portas e elevadores como casos especiais | Malhas em movimento, destruição, streaming |
| Estrutura de busca | Árvore BSP, minutos para compilar | BVH, construída em cerca de 0,3 ms para 12.486 objetos numa GTX 690 |

Cortar uma rocha esculpida de 50.000 triângulos em planos arbitrários multiplica os seus triângulos, e destrói a ordem em que a GPU reaproveita os cantos deles. As engines hoje usam uma ==bounding volume hierarchy== (BVH), uma árvore de caixas em volta dos objetos, para descobrir o que um raio ou um corpo atinge. Para evitar sombrear pixels escondidos, elas desenham a profundidade primeiro e pulam o que fica atrás dela (um depth pre-pass e a oclusão Hi-Z).

---

## Onde as árvores BSP ainda são usadas

- Editores de nível que montam salas com blocos simples, como o TrenchBroom, o Hammer e os Geometry Brushes da Unreal. Somar e subtrair sólidos convexos (CSG) combina com um espaço dividido por planos.
- Renderizadores por software e hardware antigo sem buffer de profundidade.
- Perguntas como em qual sala ou zona sonora um ponto está. Uma descida pela árvore responde isso com `O(log N)` produtos escalares, e as salas nunca se sobrepõem.

## Modos de falha comuns

- Escolher divisores só para deixar a árvore equilibrada. Isso ignora quantas paredes são cortadas, e pode triplicar o número de segmentos num mapa de interiores.
- Colocar objetos móveis na árvore. Reconstruir uma BSP enquanto o jogo roda trava o frame. Mantenha as coisas móveis numa grade ou BVH separada.
- Usar tolerâncias diferentes em `classify` e em `split`. Fatias finas caem dos dois lados, ou de nenhum. Elas deixam frestas de um pixel de largura que mostram frames antigos, o efeito de "sala de espelhos".
- Esperar que uma BSP impeça o overdraw numa GPU. A ordem sozinha não ajuda. A GPU também precisa rejeitar os pixels escondidos antes de sombreá-los (early-Z), e você ainda precisa descartar o que está escondido ou fora de vista.
