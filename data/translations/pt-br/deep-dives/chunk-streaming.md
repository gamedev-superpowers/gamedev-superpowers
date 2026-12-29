## Por que mundos grandes travam e tremem

Imagine que você monta um mundo aberto de 20 km × 20 km com dois hábitos de níveis menores:

1. Os chunks carregam na thread principal. Um chunk de 8 MB, compactado com zlib, descompacta para cerca de 25 MB. Um núcleo de processador descompacta mais ou menos 410 MB por segundo (veja a tabela abaixo), então só essa etapa leva cerca de 60 ms. São três a quatro frames perdidos a 60 fps, toda vez que o jogador cruza para outro chunk. Ler o arquivo, montar as malhas de física, criar objetos e enviar texturas vêm por cima.
2. As posições são guardadas em `float32`. Esse número tem 24 dígitos binários, não importa quão grande seja. Longe da origem, a maior parte deles é usada pela parte grande, então o passo até o próximo número possível fica mais grosso. Esse passo se chama 1 ULP, e dobra a cada potência de dois: `ULP(x) = 2^(floor(log2(|x|)) - 23)`.

| Distância da origem | Menor passo de um `float32` | O que você vê |
| --- | --- | --- |
| `100 m` | `0,0076 mm` | Nada |
| `1.000 m` (`1 km`) | `0,061 mm` | Nada |
| `10.000 m` (`10 km`) | `0,98 mm` (`~1 mm`) | Sombras tremulam, e decals finos nas paredes piscam |
| `16.384 m` (`16,4 km`) | `1,95 mm` (`~2 mm`) | A arma em primeira pessoa treme, e objetos parados vibram |
| `65.536 m` (`65,5 km`) | `7,81 mm` (`~8 mm`) | Personagens andam em pequenos saltos, e colisões dão errado |
| `1.000.000 m` (`1.000 km`) | `6,25 cm` | Malhas se rasgam, e ninguém consegue jogar |

Mundos abertos sem telas de carregamento resolvem isso em três partes. Os arquivos são lidos e descompactados em segundo plano, com uma quantidade fixa de memória. O mundo é deslocado para que o jogador fique perto da origem. E a troca entre terreno distante e terreno próximo fica escondida.

---

## Carregando em segundo plano

A thread que desenha nunca pode esperar por um arquivo ou pela GPU (`vkQueueWaitIdle`). Divida o carregamento em quatro etapas que rodam por conta própria. Cada uma tem um limite fixo, e ring buffers passam o trabalho de uma para a seguinte:

```text
Thread principal    Thread de I/O / DirectStorage     Pool de workers (CPU ou GPU)   Fila de transferência
────────────        ──────────────────────────        ────────────────────────       ─────────────────────
[Enfileira pedido] ►  Ring buffer SPSC (64 slots)  ►  Leitura assíncrona (NVMe 3-7 GB/s)
                                                               │
                                                               ▼
                                                    Descompacta num staging ring
                                                    fixo de 64 MB (LZ4 / GDeflate)
                                                               │
                                                               ▼
[Troca no commit] ◄──  Fence sinalizado (<0,1 ms)  ◄──  Cópia DMA assíncrona -> VRAM
```

### Descompactar é mais lento do que ler

Escolha um formato de compressão pela velocidade com que ele descompacta, além de pelo quanto ele encolhe os arquivos. Esses números vêm do próprio benchmark do projeto LZ4. São de um núcleo de processador e contam bytes descompactados:

| Formato | Razão | Descompactação, um núcleo | Bom para |
| --- | --- | --- | --- |
| `zlib` / `deflate`, nível 6 | `3,1×` | cerca de `410 MB/s` | Downloads e patches, não streaming |
| `Zstd`, nível 1 | `2,9×` | cerca de `1.570 MB/s` | Um equilíbrio, quando alguns núcleos estão livres |
| `LZ4` | `2,1×` | cerca de `5.060 MB/s` | Drives rápidos, ou um processador ocupado |

Os seus dados e o seu processador vão dar outros números, então meça. A tabela mostra o problema de qualquer forma. O drive de um PS5 lê 5,5 GB/s, e se esses dados estivessem compactados com Zstd, cerca de dez núcleos teriam de descompactá-los (5,5 × 2,9 ÷ 1,57).

Com leituras de arquivo comuns, um chunk vai do drive para a memória, passa pelo processador para ser descompactado, entra num buffer de staging e só então vai para a GPU. Consoles têm hardware extra para a descompactação. No Windows, o DirectStorage pode fazer isso na GPU, com um formato chamado GDeflate. Ele divide o arquivo em tiles de 64 KB que os núcleos de shader descompactam lado a lado, e o processador fica livre para o jogo.

### Um ring buffer entre duas threads

A thread principal coloca pedidos, e a thread de I/O os retira. Só uma thread escreve e só uma lê, então o buffer não precisa de lock. Uma fila assim se chama SPSC, de single producer e single consumer:

```cpp
#include <atomic>
#include <cstdint>

// Guarda CapacityPow2 - 1 itens: um slot fica vazio para diferenciar cheio de vazio.
template <typename T, uint32_t CapacityPow2>
class SpscRingBuffer {
    static_assert((CapacityPow2 & (CapacityPow2 - 1)) == 0, "Capacity must be power of 2");
    static constexpr uint32_t MASK = CapacityPow2 - 1;

    alignas(64) std::atomic<uint32_t> head{0}; // escrito pelo produtor (thread principal)
    alignas(64) std::atomic<uint32_t> tail{0}; // escrito pelo consumidor (thread de I/O)
    T slots[CapacityPow2]{};

public:
    bool tryPush(const T& item) {
        uint32_t h = head.load(std::memory_order_relaxed);
        uint32_t next = (h + 1) & MASK;
        if (next == tail.load(std::memory_order_acquire)) return false; // cheio
        slots[h] = item;
        head.store(next, std::memory_order_release);
        return true;
    }

    bool tryPop(T& outItem) {
        uint32_t t = tail.load(std::memory_order_relaxed);
        if (t == head.load(std::memory_order_acquire)) return false; // vazio
        outItem = slots[t];
        tail.store((t + 1) & MASK, std::memory_order_release);
        return true;
    }
};
```
```plain
Uma caixa de correio em que a thread principal deixa pedidos para a thread que carrega pedaços do mundo. Nenhuma das duas precisa esperar pela outra.

1. A caixa é um anel. A thread principal mexe só na ponta de escrita, e a thread de carregamento só na ponta de leitura.
2. As duas pontas ficam pelo menos 64 bytes distantes na memória. Se fossem vizinhas, os núcleos do processador ficariam disputando o mesmo pedaço de memória.
3. Para pedir, verifique se há espaço, escreva o pedido e então avance a ponta de escrita. Para pegar um pedido, verifique se há um, leia-o e então avance a ponta de leitura.
4. Um lugar sempre fica vazio. Sem ele, um anel cheio e um vazio pareceriam iguais.
```

> [!IMPORTANT] Dê à memória de staging um tamanho fixo
> Aloque o buffer de staging uma vez, quando o jogo começa. Um tamanho comum é `64–128 MB` de memória que o processador pode escrever e a GPU pode ler. O jogador pode entrar numa cidade densa mais depressa do que a GPU consegue copiar. Quando o buffer estiver cheio, espere antes de começar a próxima leitura. Se você alocar mais memória toda vez, o jogo pode ficar sem ela.

---

## Mantendo o jogador perto da origem

Guardar tudo em `float64` deixaria os passos pequenos o bastante. Mas shaders em GPUs de consumo rodam isso de 16 a 64 vezes mais devagar do que `float32`, e engines de física costumam calcular em `float32` por velocidade. Primeiro confira o que a sua engine já faz. A Unreal 5 guarda posições do mundo em 64 bits (Large World Coordinates), o Godot pode ser compilado com precisão dupla, e o Jolt tem um modo opcional para isso.

Se a sua não faz nada, guarde a posição verdadeira em 64 bits (`double3`, ou `int32_t sector + float3 local`), e mantenha toda a física e o desenho perto de `(0, 0, 0)`. Isso tem duas partes:

1. ==Origem flutuante==, para física e objetos do jogo. Mantenha um `WorldOrigin` em 64 bits. Quando o jogador se afasta demais do `(0, 0, 0)` local, por exemplo `2.048 m`, desloque-o com `WorldOrigin += delta`. No mesmo frame, subtraia `delta` de todo corpo ativo, emissor de partículas, waypoint e chunk carregado. Até `2.048 m`, os passos de um `float32` são de `0,12 mm` ou menos.
2. ==Renderização relativa à câmera==, para a GPU. No processador, calcule em `double` a posição de um objeto em relação à câmera: `relPos = objWorldPos - cameraWorldPos`. Só o resultado vira `float32`. Tudo perto da câmera fica com números pequenos, e o erro se mantém abaixo de um milímetro, mesmo num sistema solar de 100 milhões de quilômetros.

```cpp
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3f { float x, y, z; };
struct Vec3d { double x, y, z; };

// Setor mais deslocamento local: passos abaixo de um décimo de milímetro, em qualquer lugar
struct WorldCoord {
    static constexpr double SECTOR_SIZE = 1024.0;
    int64_t sx = 0, sy = 0, sz = 0; // índice do setor
    Vec3f   local{0.0f, 0.0f, 0.0f}; // sempre mantido perto de [-512, +512]

    void normalize() {
        auto fixAxis = [](int64_t& s, float& l) {
            double shift = std::floor((static_cast<double>(l) + SECTOR_SIZE * 0.5) / SECTOR_SIZE);
            if (shift != 0.0) {
                s += static_cast<int64_t>(shift);
                l -= static_cast<float>(shift * SECTOR_SIZE);
            }
        };
        fixAxis(sx, local.x);
        fixAxis(sy, local.y);
        fixAxis(sz, local.z);
    }

    // Vetor float32 exato relativo à câmera (seguro para uniforms e shaders da GPU).
    Vec3f relativeTo(const WorldCoord& origin) const {
        double dx = static_cast<double>(sx - origin.sx) * SECTOR_SIZE + (local.x - origin.local.x);
        double dy = static_cast<double>(sy - origin.sy) * SECTOR_SIZE + (local.y - origin.local.y);
        double dz = static_cast<double>(sz - origin.sz) * SECTOR_SIZE + (local.z - origin.local.z);
        return { static_cast<float>(dx), static_cast<float>(dy), static_cast<float>(dz) };
    }
};

struct ActiveEntity {
    Vec3f localPos; // coordenada float32 dentro da origem atual de física/renderização
};

class FloatingOrigin {
public:
    static constexpr float REBASE_THRESHOLD = 2048.0f; // mantém o ULP de float32 em 0,12 mm ou menos
    WorldCoord origin{};

    // Chame uma vez por frame antes do passo de física; desloca tudo de volta para perto de (0, 0, 0).
    bool rebaseIfNeeded(Vec3f& playerLocalPos, std::vector<ActiveEntity>& entities) {
        float distSq = playerLocalPos.x * playerLocalPos.x
                     + playerLocalPos.y * playerLocalPos.y
                     + playerLocalPos.z * playerLocalPos.z;
        if (distSq < REBASE_THRESHOLD * REBASE_THRESHOLD) return false;

        // Arredonda o deslocamento para metros inteiros (ou múltiplos exatos de setor) para evitar deriva de arredondamento.
        Vec3f shift{
            std::round(playerLocalPos.x),
            std::round(playerLocalPos.y),
            std::round(playerLocalPos.z)
        };

        origin.local.x += shift.x;
        origin.local.y += shift.y;
        origin.local.z += shift.z;
        origin.normalize();

        playerLocalPos.x -= shift.x;
        playerLocalPos.y -= shift.y;
        playerLocalPos.z -= shift.z;

        for (auto& e : entities) {
            e.localPos.x -= shift.x;
            e.localPos.y -= shift.y;
            e.localPos.z -= shift.z;
        }
        return true; // quem chama também precisa deslocar o broadphase da física, os pools de partículas e o listener de áudio
    }
};
```
```plain
Mantém as coisas estáveis longe do meio do mapa. Os números que um jogo usa ficam mais grossos conforme crescem. A 100 km, o menor passo possível é de 8 mm, e um personagem começa a tremer.

1. Guarde um lugar como o número de um bloco, cada um com 1.024 metros de largura, mais a distância dentro desse bloco. A distância fica pequena, então continua exata.
2. O jogo em si roda perto do zero. Quando o jogador fica 2.048 metros longe dele, arredonde a posição do jogador para metros inteiros.
3. Tire essa quantidade do jogador e de tudo o mais que está ativo, e some-a à origem guardada. Nada se moveu de fato, mas todos os números voltaram a ser pequenos.
4. Física, partículas e som também precisam ser deslocados. O código avisa quem chamou quando isso acontece.
```

---

## Trocando terra distante por terra próxima

De longe, um chunk inteiro é desenhado como uma malha simples. Isso se chama HLOD, de hierarchical level of detail. Quando o jogador se aproxima, o chunk completo toma o lugar dela. Duas coisas costumam dar errado aí: o terreno salta visivelmente, ou o jogador cai através do chão.

### 1. Duas distâncias, uma para carregar e outra para descarregar

Não use um limite único, `if (dist < 600 m) load(); else unload();`. Um jogador que anda entre `599,9 m` e `600,1 m` então carrega e descarrega o mesmo chunk sem parar. Faça a distância para descarregar `15%–25%` maior. Essa folga se chama ==histerese==:

```cpp
enum class ChunkState : uint8_t { Unloaded, LoadingIO, Decompressing, UploadingGPU, Ready };

struct ChunkRecord {
    int32_t    cx, cz;
    ChunkState state = ChunkState::Unloaded;
    float      fadeAlpha = 0.0f; // 0 = proxy HLOD visível, 1 = chunk completo visível
    bool       hasPhysicsCollider = false;
};

// Máquina de estados com histerese: carrega a 600 m, descarrega só depois de 740 m.
void updateChunkStreaming(ChunkRecord& chunk, float distToPlayer, float dt) {
    constexpr float LOAD_RADIUS   = 600.0f;
    constexpr float UNLOAD_RADIUS = 740.0f; // a faixa de histerese de 140 m impede o vaivém

    if (chunk.state == ChunkState::Unloaded && distToPlayer < LOAD_RADIUS) {
        chunk.state = ChunkState::LoadingIO; // Enfileira no SpscRingBuffer
    } else if (chunk.state == ChunkState::Ready && distToPlayer > UNLOAD_RADIUS) {
        // Só descarrega depois de esmaecer; libera os buffers da GPU e o BVH de física com segurança.
        chunk.fadeAlpha = std::max(0.0f, chunk.fadeAlpha - dt * 3.0f);
        if (chunk.fadeAlpha <= 0.0f) {
            chunk.state = ChunkState::Unloaded;
            chunk.hasPhysicsCollider = false;
        }
    } else if (chunk.state == ChunkState::Ready && chunk.fadeAlpha < 1.0f) {
        chunk.fadeAlpha = std::min(1.0f, chunk.fadeAlpha + dt * 3.0f);
    }
}
```
```plain
Decide quando um pedaço do mundo é carregado e quando sai.

1. Um pedaço que não está lá é pedido quando o jogador chega a 600 metros.
2. Ele só sai quando o jogador está a mais de 740 metros. Sem essa diferença, quem anda para lá e para cá pela linha carregaria e largaria o mesmo pedaço sem parar.
3. Um pedaço novo surge aos poucos ao longo de um terço de segundo, no lugar da versão simples pela distância.
4. Um pedaço que precisa sair desaparece gradualmente primeiro. Só então perde a colisão e a memória.
```

### 2. Escondendo a troca

Não troque de uma malha para a outra num único frame.

- Desenhe as duas por `0,3 s`, a malha distante com `alpha = 1 - fadeAlpha` e o chunk novo com `alpha = fadeAlpha`. Transparência de verdade precisaria de ordenação, então deixe de fora pixels individuais: `if (fadeAlpha < bayer4x4(gl_FragCoord.xy)) discard;`. Isso se chama dithering, e o padrão pode ser uma matriz Bayer 4×4 ou o interleaved gradient noise. O anti-aliasing temporal (TAA) mistura vários frames, o que transforma o padrão num esmaecimento suave.
- No terreno, chunks vizinhos podem ter números diferentes de vértices ao longo da borda compartilhada, e aparecem frestas entre eles. Mova os vértices da borda mais fina para cima da mais grossa no vertex shader, o que se chama geomorphing. Ou deixe uma faixa de triângulos pendurada em cada borda, uma saia.

### 3. Nunca sem chão

Um carro esportivo a `70 m/s` (`252 km/h`) atravessa um chunk de `128 m` em `1,8 segundo`. Se a colisão chegar depois da imagem, o carro cai através do chão.

- Carregue a colisão antes de qualquer outra coisa. Mantenha um anel de cerca de `250 m` em volta do jogador, e faça-o alcançar mais longe na direção do movimento. A árvore de busca para colisões, um BVH, deve ser construída junto com o jogo, para que carregá-la seja pouco mais que uma cópia.
- Acrescente o novo collider primeiro, verifique que tudo continua tocando o chão, e só então remova o grosseiro.
- Quando o drive está lento demais, por exemplo um HD depois de um teleporte, congele os objetos em movimento na borda da terra que ainda não existe. Um esmaecimento curto ou uma desaceleração também servem. Todos são melhores do que uma queda através do mundo.

---

## Erros comuns

- Coisas distantes continuam com posições `float32` locais. Cada deslocamento da origem as empurra mais para longe, e as suas posições perdem dígitos para sempre. Guarde tudo que não está carregado como um `WorldCoord`, e converta quando voltar.
- Só as malhas são deslocadas. Rastros, tecidos e o broadphase da física (a sua primeira busca grosseira por contatos) são fáceis de esquecer. Com a origem antiga, uma fita se estica 2 km pelo céu por um frame, e a física encontra contatos que não existem. Envie um evento `onOriginRebased(shift)` para todo sistema que guarda posições, no mesmo frame.
- A colisão é construída enquanto o jogo roda. A máquina do jogador então repete um trabalho que você poderia fazer uma vez, no build. Salve as árvores prontas junto das malhas, e carregá-las é pouco mais que uma cópia.
- Shaders usam `float64`. Com posições em `dvec3`, o trabalho de vértice roda de 16 a 64 vezes mais devagar em GPUs de consumo. Subtraia `cameraPos` em `double` no processador, e envie matrizes `float32` relativas à câmera.
- A memória da GPU é liberada cedo demais. Quando um chunk cruza `UNLOAD_RADIUS`, a GPU ainda pode estar desenhando-o nos últimos um ou dois frames. Liberar os buffers então derruba a GPU (`VK_ERROR_DEVICE_LOST`). Coloque-os numa lista, e libere-os depois de `MAX_FRAMES_IN_FLIGHT`, normalmente de 2 a 3 frames.
