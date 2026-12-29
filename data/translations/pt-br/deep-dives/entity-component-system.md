## Por que o layout da memória importa

Um Entity Component System (ECS) costuma ser ensinado como uma alternativa mais organizada à herança de classes. Isso é um efeito colateral útil. Jogos com muitas entidades usam um principalmente por causa da ==latência de memória==, o tempo que a CPU espera para os dados chegarem.

Em uma CPU de desktop moderna:

| Nível de memória | Tamanho típico | Latência aproximada | Custo relativo |
| --- | --- | --- | --- |
| Cache de dados L1 | 32–64 KB / núcleo | ~1 ns (~4 ciclos) | 1× |
| Cache L2 | 256 KB–2 MB / núcleo | ~4 ns (~14 ciclos) | 4× |
| Cache L3 | 16–96 MB compartilhado | ~12 ns (~40 ciclos) | 12× |
| RAM principal (DRAM) | 16–64 GB | ~80–100 ns (~300 ciclos) | ~80–100× |

A CPU nunca busca um único `float` na RAM. Ela busca uma ==linha de cache==, um bloco de 64 bytes.

Suponha que um sistema de movimento atualize 100.000 entidades, e que cada uma seja um objeto próprio em algum lugar do heap. Todos os dados de uma entidade ficam juntos, como em um array de estruturas (AoS):

```text
AoS / Entidade com ponteiros (~192 bytes por entidade, espalhada no heap):
Linha de cache 0 (64 B): [ vptr 8B | id 4B | pos 8B | vel 8B | hp 4B | name[32] 32B ]
Linha de cache 1 (64 B): [ aiState 16B | meshPtr 8B | animPtr 8B | inventoryPtr 8B | ... ]
Linha de cache 2 (64 B): [ flags 4B | cooldowns[12] 48B | padding 12B ]
                           ^^^^^^^
   O laço de movimento carrega a linha 0 de cada entidade e usa pos (8B) + vel (8B): 16 dos 64 bytes.
   A próxima entidade está em outro lugar, então a linha dela precisa ser buscada separadamente.
```

O outro jeito dá a cada campo um array próprio. Isso é um array de estruturas (SoA):

```text
SoA / Blocos de arquétipo (64 bytes = 16 floats empacotados):
px[]: [ x0 | x1 | x2 | x3 | x4 | x5 | x6 | x7 | x8 | x9 | x10 | x11 | x12 | x13 | x14 | x15 ]
vx[]: [ vx0| vx1| vx2| vx3| vx4| vx5| vx6| vx7| vx8| vx9| vx10| vx11| vx12| vx13| vx14| vx15 ]
                       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   100% de cada linha de cache de 64 bytes buscada é usada!
   O acesso sequencial deixa a CPU carregar à frente, e o compilador pode usar AVX2 (8 floats por instrução) ou NEON (4).
```

A tabela seguinte mostra quanto custou por entidade o mesmo passo de movimento em um pequeno teste em C++. Os objetos tinham 192 bytes e uma função virtual `step`, e eram acessados por ponteiros embaralhados. O teste foi compilado com MSVC `/O2` e rodou três vezes em um Ryzen 7 5700X.

| Entidades | Objetos | Empacotado, uma a uma | Empacotado, SIMD | Atualização total |
| --- | --- | --- | --- | --- |
| 500 | 1,7 ns | 0,8 ns | 0,2 ns | 0,9 µs → 0,1 µs |
| 100.000 (19 MB) | 3,9 ns | 0,8 ns | 0,2 ns | 0,39 ms → 0,02 ms |
| 400.000 (77 MB, maior que o cache L3) | 14–16 ns | 0,8 ns | 0,2 ns | 6 ms → 0,08 ms |

Um objeto custa bem menos que os 80–100 ns de uma ida à RAM, porque a CPU tem várias cargas a caminho ao mesmo tempo. A versão empacotada custa o mesmo por entidade em qualquer quantidade. A versão com objetos fica mais lenta sempre que os dados passam do tamanho de um cache.

---

## Movendo arrays empacotados em C++

Em um ECS, uma entidade é só um ID inteiro, muitas vezes junto com um contador de geração, para que um ID antigo possa ser reconhecido. Um componente são dados simples, sem métodos virtuais. Um sistema é um laço sobre arrays empacotados:

```cpp
struct MovementChunk {
    static constexpr size_t CAPACITY = 1024;
    size_t count = 0;

    // 32-byte aligned for AVX2 SIMD (8 floats per register)
    alignas(32) float px[CAPACITY];
    alignas(32) float py[CAPACITY];
    alignas(32) float vx[CAPACITY];
    alignas(32) float vy[CAPACITY];
};

void stepMovement(MovementChunk& c, float dt) {
    // Compiler auto-vectorizes this loop cleanly: no aliasing, no branches,
    // no virtual dispatch, 100% cache-line utilization.
    float* __restrict px = c.px;
    float* __restrict py = c.py;
    const float* __restrict vx = c.vx;
    const float* __restrict vy = c.vy;

    const size_t n = c.count;
    for (size_t i = 0; i < n; ++i) {
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
    }
}
```
```plain
Move até 1.024 coisas de uma vez.

1. Todas as posições x ficam uma ao lado da outra na memória. Depois vêm todas as posições y, e então as velocidades. Em uma lista de objetos inteiros, tudo o mais sobre um objeto ficaria no meio.
2. O laço soma a cada posição a velocidade vezes o tempo. Como os números estão em fila, o processador carrega vários de uma vez e consegue trabalhar em oito por vez.
```

### Duas formas de guardar componentes

Um ==arquétipo== é um conjunto exato de componentes. Entidades com o mesmo conjunto compartilham uma tabela, dividida em blocos. Um conjunto esparso faz o inverso e guarda um array para cada tipo de componente.

| Layout | Usado por | Rápido em | Caro em |
| --- | --- | --- | --- |
| Blocos de arquétipo | Unity DOTS, Flecs, Bevy | Percorrer entidades, porque todos os componentes correspondentes ficam no mesmo bloco | Adicionar ou remover um componente durante a execução, que copia a entidade para outra tabela |
| Conjuntos esparsos | EnTT | Adicionar e remover componentes (O(1), trocando com o último) | Consultas sobre vários componentes, que precisam de uma busca de índice para cada componente extra |

---

## Quando um ECS não compensa

Meça antes de reconstruir um jogo em volta de um ECS.

- Um jogo com 300 entidades que gasta 12 ms dos seus 16,6 ms em shaders de fragmento, ou no broadphase de física (o primeiro teste de colisão, grosseiro), não tem o que ganhar. No teste acima, mover 500 objetos levou menos de um microssegundo. A reescrita só tornaria mais difíceis de ler e depurar a interface, as missões, os diálogos e os scripts únicos de chefe.
- Você pode ter o layout empacotado sem um framework de ECS. Muitas vezes um ou dois laços (balas, boids, partículas, transformações de animação) levam a maior parte do tempo de CPU. Coloque os dados deles em `std::vector` simples ou arrays `Float32Array` e deixe o resto do jogo simples.
- Ponteiros podem voltar dentro de um ECS. Uma `std::string`, um `GameObject*` ou um objeto gerenciado no heap dentro de um componente traz de volta as falhas de cache que você queria evitar.

---

## Falhas comuns

- Mudar componentes dentro de um laço. Adicioná-los ou removê-los enquanto se percorre um arquétipo torna inválidos os índices do bloco. Entidades são puladas, ou o jogo trava. Escreva as mudanças em um buffer de comandos e aplique-as entre dois sistemas.
- Arquétipos pequenos demais e em excesso. 20 componentes de etiqueta sim-ou-não (`IsPoisoned`, `IsStunned`, `IsWet`...) permitem 2²⁰ combinações, cerca de um milhão. Cada combinação que aparece ganha seus próprios blocos, e cada bloco pode ter só uma ou duas entidades. O laço volta então a pular pela memória. Guarde os estados que mudam com frequência como bits em um só campo.
- Medir uma build de depuração, ou 500 entidades. Com 500 entidades a versão empacotada já era oito vezes mais rápida no nosso teste, e economizou 0,8 microssegundo. Uma razão não diz nada até você ver os milissegundos, na quantidade de entidades que vai lançar, em uma build otimizada.
