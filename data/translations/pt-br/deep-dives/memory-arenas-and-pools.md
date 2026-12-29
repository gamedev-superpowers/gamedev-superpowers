## As duas contas que um heap geral manda

Um jogo que chama `malloc` e `free` (ou `new` e `delete`) para tudo paga duas vezes.

A primeira conta é de ==tempo==. Um alocador de propósito geral precisa aceitar qualquer tamanho, liberado em qualquer ordem, a partir de qualquer thread. Para isso ele mantém listas livres, divide e junta blocos e usa locks. No programa abaixo, 2.000 alocações pequenas por frame pelo `malloc` do runtime C do Windows custaram de 140 a 370 nanossegundos cada, em cinco execuções: entre um quarto e três quartos de milissegundo por frame, para memória que de qualquer forma é descartada no fim do frame.

A segunda conta é de ==fragmentação==. Blocos de vida curta e de vida longa se intercalam, os curtos são liberados e os longos ficam para trás como ilhas. Existe memória livre, só que não em um pedaço só. Na simulação abaixo, o heap não conseguiu achar um bloco de 46 posições enquanto 195 estavam livres, porque o maior buraco tinha 28. Num console com orçamento fixo de memória, isso é um crash uma hora depois de começar a jogar.

As duas contas vêm do mesmo erro: pedir a um alocador que não sabe nada sobre tempo de vida para gerenciar objetos cujo tempo de vida você já conhece.

---

## Os jogos conhecem o tempo de vida

Ordene as alocações de um jogo pelo tempo que elas vivem e quase todas caem em poucos grupos:

| Tempo de vida | Exemplos | Alocador |
| --- | --- | --- |
| Um frame | strings do HUD, resultados de caminho, listas de culling, command buffers | ==arena de frame==, zerada a cada frame |
| Dois frames | dados que a GPU ou um job lê depois do frame que os escreveu | duas arenas de frame, alternadas |
| Uma fase | geometria da fase, navmesh, props criados | arena da fase, zerada ao descarregar |
| Muitos curtos, de um tamanho só | balas, partículas, inimigos, vozes de som | ==pool== de slots de tamanho fixo |
| A execução inteira | sistemas do engine, registros de assets | alocar uma vez, na inicialização |
| Desconhecido | conteúdo criado pelo usuário, ferramentas de editor | heap geral (ele ainda é útil) |

David Hanson descreveu a ideia da arena em 1990: agrupar alocações pelo tempo de vida e liberar cada grupo de uma vez. O engine da Naughty Dog rodava o sistema de jobs em heaps por frame marcados, liberados em bloco quando todo frame que os usava já tinha terminado (Christian Gyrling, GDC 2015), e a Unity expõe a mesma ideia para C# como `Allocator.Temp`, `TempJob` e `Persistent`.

---

## O programa completo

Ele compila com qualquer compilador C11: `cc -std=c11 -O2 -DNDEBUG arena.c -o arena`, e roda limpo sob AddressSanitizer e UBSan. (Os números aqui vieram de `zig cc` no Windows, ligado ao `malloc` do runtime C do Windows; alocadores de outras plataformas são diferentes, então rode no seu.)

```c
// Arena, pool and a first-fit heap, side by side. Build: cc -O2 arena.c -o arena && ./arena
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <time.h>

// ---------- Arena: a pointer that only moves forward ----------
typedef struct { uint8_t *base; size_t cap, used, peak; } Arena;

Arena arena_make(size_t cap) { Arena a = { malloc(cap), cap, 0, 0 }; assert(a.base); return a; }

void *arena_push(Arena *a, size_t size, size_t align) {      // align must be a power of two
    size_t start = (a->used + (align - 1)) & ~(align - 1);
    if (start + size > a->cap) return NULL;                   // out of space: caller decides (assert in debug)
    a->used = start + size;
    if (a->used > a->peak) a->peak = a->used;
    return a->base + start;
}
#define PUSH(a, T, n) ((T *)arena_push((a), sizeof(T) * (n), _Alignof(T)))

size_t arena_mark(Arena *a) { return a->used; }
void arena_reset_to(Arena *a, size_t mark) {
#ifndef NDEBUG
    memset(a->base + mark, 0xCD, a->used - mark);             // poison: stale pointers read garbage at once
#endif
    a->used = mark;
}

// ---------- Pool: fixed-size slots, free list threaded through the free slots ----------
typedef struct { uint32_t index, gen; } Handle;               // gen catches use after free
typedef struct { uint8_t *slots; uint32_t *gen; size_t slot_size; uint32_t count, free_head, live; } Pool;
#define POOL_END 0xFFFFFFFFu

Pool pool_make(size_t slot_size, uint32_t count) {
    if (slot_size < sizeof(uint32_t)) slot_size = sizeof(uint32_t);
    Pool p = { malloc(slot_size * count), calloc(count, sizeof(uint32_t)), slot_size, count, 0, 0 };
    for (uint32_t i = 0; i < count; i++) *(uint32_t *)(p.slots + i * slot_size) = i + 1 < count ? i + 1 : POOL_END;
    return p;
}
Handle pool_alloc(Pool *p) {
    if (p->free_head == POOL_END) return (Handle){ POOL_END, 0 };
    uint32_t i = p->free_head;
    p->free_head = *(uint32_t *)(p->slots + i * p->slot_size);
    p->live++;
    return (Handle){ i, p->gen[i] };
}
void *pool_get(Pool *p, Handle h) { return h.index < p->count && p->gen[h.index] == h.gen ? p->slots + h.index * p->slot_size : NULL; }
void pool_free(Pool *p, Handle h) {
    if (!pool_get(p, h)) return;                              // double free or stale handle: ignored
    p->gen[h.index]++;
    *(uint32_t *)(p->slots + h.index * p->slot_size) = p->free_head;
    p->free_head = h.index; p->live--;
}

// ---------- A first-fit heap over 64-byte blocks, to watch fragmentation ----------
#define BLOCKS 2560                                           // 160 KB in 64-byte blocks
typedef struct { uint8_t used[BLOCKS]; uint64_t scanned; } Heap;
int heap_alloc(Heap *h, int n) {
    int run = 0;
    for (int i = 0; i < BLOCKS; i++) { h->scanned++; run = h->used[i] ? 0 : run + 1;
        if (run == n) { memset(h->used + i - n + 1, 1, n); return i - n + 1; } }
    return -1;
}
void heap_free(Heap *h, int at, int n) { memset(h->used + at, 0, n); }
int free_blocks(Heap *h) { int n = 0; for (int i = 0; i < BLOCKS; i++) n += !h->used[i]; return n; }
int largest_free(Heap *h) { int best = 0, run = 0; for (int i = 0; i < BLOCKS; i++) { run = h->used[i] ? 0 : run + 1; if (run > best) best = run; } return best; }

static uint32_t rng = 12345;
static uint32_t rnd(void) { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return rng; }
static double now(void) { struct timespec t; timespec_get(&t, TIME_UTC); return t.tv_sec + t.tv_nsec * 1e-9; }

int main(void) {
    enum { FRAMES = 2000, PER_FRAME = 2000 };

    // 1. Speed: the same per-frame temporary allocations through malloc/free and through an arena.
    static void *ptrs[PER_FRAME];
    double t0 = now(); uint64_t sink = 0;
    for (int f = 0; f < FRAMES; f++) {
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = malloc(n); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        for (int i = 0; i < PER_FRAME; i++) free(ptrs[(i * 7919) % PER_FRAME]);   // freed in scattered order
    }
    double t_malloc = now() - t0;
    Arena frame = arena_make(1 << 20);
    t0 = now();
    for (int f = 0; f < FRAMES; f++) {
        size_t m = arena_mark(&frame);
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = arena_push(&frame, n, 16); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        arena_reset_to(&frame, m);                                                  // one store frees all 2,000
    }
    double t_arena = now() - t0;
    double per = 1e9 / ((double)FRAMES * PER_FRAME);
    printf("malloc+free: %.1f ns per allocation\narena:       %.1f ns per allocation (peak %zu KB)\n",
           t_malloc * per, t_arena * per, frame.peak / 1024);

    // 2. Fragmentation: long-lived enemies and short-lived temporaries share one first-fit heap.
    Heap heap = {0}; int fails = 0;
    typedef struct { int at, n, ttl; } Block;
    static Block live[4096]; int nlive = 0;
    for (int f = 0; f < 600; f++) {
        if (rnd() % 2) { int at = heap_alloc(&heap, 4); if (at < 0) fails++; else live[nlive++] = (Block){ at, 4, 200 + rnd() % 400 }; }
        for (int k = 0; k < 24; k++) { int n = 1 + rnd() % 48; int at = heap_alloc(&heap, n);
            if (at < 0 && !fails++) printf("first failure, frame %d: wanted %d blocks, %d of %d free, largest run %d\n",
                                           f, n, free_blocks(&heap), BLOCKS, largest_free(&heap));
            if (at < 0) continue; else live[nlive++] = (Block){ at, n, 1 + rnd() % 3 }; }
        for (int i = 0; i < nlive; ) { if (--live[i].ttl <= 0) { heap_free(&heap, live[i].at, live[i].n); live[i] = live[--nlive]; } else i++; }
    }
    printf("first-fit heap after 600 frames: %d failed allocations, %.0f blocks scanned per allocation\n",
           fails, (double)heap.scanned / (600 * 24.5));

    // 3. Pool: handles survive reuse safely.
    Pool enemies = pool_make(96, 256);
    Handle a = pool_alloc(&enemies); pool_free(&enemies, a);
    Handle b = pool_alloc(&enemies);                                                // reuses a's slot
    printf("pool: slot reused %s, stale handle %s, live %u\n", a.index == b.index ? "yes" : "no",
           pool_get(&enemies, a) ? "still valid (bug)" : "rejected", enemies.live);
    return (int)(sink & 0);
}
```
```plain
Três jeitos de entregar memória, e uma corrida entre eles.

1. A arena é como um bloco de anotações. Ela entrega a próxima parte livre da página e nunca pega nenhuma parte de volta. No fim do frame, a página inteira é apagada de uma vez.
2. A pool é um rack de caixas iguais, para coisas que entram e saem, como inimigos. Uma caixa que volta é reaproveitada. Cada caixa conta quantas vezes isso aconteceu, então uma reivindicação antiga sobre ela é reconhecida e recusada.
3. O heap entrega partes de qualquer tamanho e procura um espaço vazio a cada vez. Depois de um tempo, a memória livre fica espalhada em muitos vãos pequenos, e uma parte grande não cabe em nenhum deles.
4. O programa mede a arena contra o `malloc` usual, conta quantas vezes o heap falha mesmo havendo memória livre suficiente, e confere se a pool recusa uma reivindicação antiga.
```

### O que ele imprimiu

```text
malloc+free: 370.8 ns per allocation
arena:       14.3 ns per allocation (peak 292 KB)
first failure, frame 527: wanted 46 blocks, 195 of 2560 free, largest run 28
first-fit heap after 600 frames: 1 failed allocations, 1014 blocks scanned per allocation
pool: slot reused yes, stale handle rejected, live 1
```

Em cinco execuções, a arena foi de 18 a 34 vezes mais rápida que `malloc` mais `free` para as mesmas 2.000 alocações por frame (4,8 a 16,8 ns contra 139 a 371 ns; a variação vem de outra carga na máquina, a proporção se manteve). Uma execução posterior, compilada com MSVC numa máquina mais calma, deu 70 ns contra 2,1 ns, 33 vezes. Grande parte do tempo da arena é o tamanho aleatório e a escrita, não a alocação em si: um `arena_push` é uma soma, uma máscara e uma comparação. Liberar as 2.000 é uma única escrita.

O heap de first-fit mostra a outra conta. Com inimigos de vida longa entre os temporários, cada alocação percorria cerca de 1.000 blocos antes de achar um buraco, e no frame 527 um pedido de 46 blocos falhou com quatro vezes mais memória livre. A arena nunca procura e nunca fragmenta, porque nada dentro dela é liberado sozinho.

---

## Como cada peça funciona

### A arena
Uma arena é um bloco de memória e um deslocamento. Para alocar, arredonde o deslocamento para cima até o alinhamento (`(used + align - 1) & ~(align - 1)` funciona porque os alinhamentos são potências de dois), entregue esse endereço e avance o deslocamento além do pedido. Para liberar, volte o deslocamento. `arena_mark` e `arena_reset_to` dão escopos: marque, faça um trabalho temporário e volte à marca. Uma ==arena de frame== é a mesma coisa, zerada no fim de cada frame.

Dimensione com base em medição. O programa registra a ==marca d'água alta== (`peak`, 292 KB aqui); entregue com cerca de 1,5 vez o pico mais alto que você viu nos testes de jogo, e faça um assert, em todos os builds, quando um push falhar.

### A pool
Uma pool é um vetor de slots iguais. Os slots livres formam uma lista encadeada, e o link fica *dentro* do próprio slot livre, então a lista livre não custa memória extra. Alocar tira a cabeça da lista, liberar devolve o slot: ambos são O(1), e um buraco liberado tem sempre exatamente o tamanho que o próximo pedido precisa.

As pools entregam ==handles==, não ponteiros: um índice de slot mais um número de geração. Liberar um slot incrementa a geração dele, então um handle antigo para um slot que já foi reaproveitado deixa de bater, e `pool_get` devolve NULL em vez do inimigo de outra pessoa. A última linha da saída confere exatamente isso.

---

## Modos de falha

### 1. Um ponteiro que sobrevive à arena
O bug clássico de arena: um sistema guarda um ponteiro para algo alocado na arena de frame (um caminho, uma string) e lê no frame seguinte, depois da zerada. A memória continua mapeada, então nada quebra; ela só contém os dados do frame seguinte. Por isso `arena_reset_to` preenche os bytes liberados com `0xCD` nos builds de depuração: a leitura errada vira um valor de lixo óbvio na hora, em vez de uma resposta errada e rara. Se o dado precisa sobreviver, copie para uma arena de vida mais longa, ou use duas arenas de frame alternadas, para que o dado viva exatamente dois frames.

### 2. Dimensionar no chute
Uma arena que estoura não tem plano B. Acompanhe o pico de cada arena, mostre isso no seu overlay de depuração e falhe alto em todo build quando um push devolver NULL. Um fallback silencioso para `malloc` esconde o estouro até que ele volte a causar fragmentação.

### 3. Destrutores que nunca rodam
Zerar uma arena não chama destrutores. Em C++, objetos que possuem outros recursos (uma `std::string`, um handle de arquivo, uma contagem de referências) vazam quando a arena é zerada. Mantenha o conteúdo da arena trivialmente destruível, ou mantenha uma pequena lista de callbacks de limpeza por arena e execute-a ao zerar.

### 4. Compartilhar uma arena entre threads
Um alocador de bump só é barato porque ninguém mais mexe no deslocamento. Dê a cada thread de trabalho a sua arena de frame, ou avance o deslocamento com um add atômico se várias threads precisarem compartilhar uma (o que traz de volta a disputa). As pools exigem o mesmo cuidado: listas livres por thread, ou uma lista lock-free com a geração na cabeça, para evitar o problema ABA.

### 5. Misturar tempos de vida num único alocador
Uma arena de fase que também recebe lixo de cada frame cresce a cada frame até a fase acabar. Uma arena de frame que recebe um objeto de vida longa obriga você a manter o frame inteiro vivo. Cada ponto de alocação deve dizer qual é o seu tempo de vida, e um build de depuração pode marcar cada alocação com a arena dela para conferir.

---

## Quando usar

- Use uma arena de frame assim que o profiler mostrar muitas alocações pequenas por frame: strings, arrays temporários, resultados de consulta.
- Use pools para coisas criadas e destruídas em alta frequência e com tamanho fixo: projéteis, partículas, inimigos, mensagens de rede.
- Mantenha um heap geral para dados de tempo de vida realmente desconhecido. Arenas substituem a maioria das alocações, não todas.
- Em C# (Unity, ou Godot com .NET), a mesma ideia aparece como pooling de objetos e, na Unity, como containers nativos com `Allocator.Temp`; o ganho aí são menos pausas do coletor, não alocação mais rápida. O GDScript conta referências em vez de coletar lixo, então não tem pausas a evitar, só o custo de criar objetos.

## Fontes

- David R. Hanson, *Fast allocation and deallocation of memory based on object lifetimes*, Software: Practice and Experience, 1990, [doi:10.1002/spe.4380200104](https://doi.org/10.1002/spe.4380200104).
- Ryan Fleury, [Untangling Lifetimes: The Arena Allocator](https://www.rfleury.com/p/untangling-lifetimes-the-arena-allocator), 2022.
- Ginger Bill, [Memory Allocation Strategies](https://www.gingerbill.org/series/memory-allocation-strategies/), 2019: alocadores linear, stack, pool e free-list com alinhamento.
- Christian Gyrling, [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine), GDC 2015.
- Unity, [Allocator overview](https://docs.unity3d.com/Packages/com.unity.collections@2.5/manual/allocator-overview.html), pacote Collections.
