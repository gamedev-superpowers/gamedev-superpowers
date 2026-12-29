## O que é uma thread da GPU

A palavra thread engana muita gente que escreve o primeiro compute shader. Uma thread na CPU segue o seu próprio caminho. Uma thread na GPU pertence a um grupo fixo, e o grupo inteiro dá o mesmo passo ao mesmo tempo.

A NVIDIA chama esse grupo de ==warp== (32 threads). A AMD o chama de wavefront, ou wave (32 ou 64 threads). Cada posição no grupo é uma lane. Todas as lanes executam a mesma instrução no mesmo momento, cada uma com os seus próprios dados:

```text
Workgroup (64 threads) — fica numa ÚNICA unidade de computação / SM, compartilha 16–32 KB de LDS rápida
├── Wave 0: [lane 0 .. lane 31]  <-- executa 1 instrução em passo sincronizado
└── Wave 1: [lane 32 .. lane 63] <-- executa 1 instrução em passo sincronizado
```

Três coisas decorrem disso:

1. Um if pode custar os dois lados. Digamos que 1 lane de um warp de 32 entre no `if`, e as outras 31 entrem no `else`. O hardware roda os dois blocos um depois do outro, e desliga as lanes que não participam. Se os dois blocos custam o mesmo, o warp precisa do dobro do tempo.
2. Lanes vizinhas devem ler memória vizinha. Quando as lanes `0..31` leem floats de 4 bytes lado a lado, `buf[i]`, uma busca de 128 bytes atende o warp inteiro. Isso se chama ==coalescing==. Com `buf[i * 17]` ou `buf[randomIndex[i]]`, a mesma instrução pode precisar de até 32 buscas separadas.
3. Uma barreira funciona só dentro de um workgroup. As threads de um workgroup compartilham a memória rápida do chip (`var<workgroup>` no WGSL, `groupshared` no HLSL, `shared` no GLSL), e podem esperar umas pelas outras em `workgroupBarrier()`. Dois workgroups não podem esperar um pelo outro dentro de um mesmo dispatch. Termine o dispatch e comece uma segunda passada para isso.

---

## Somando muitos números

Suponha que você queira contar partículas vivas, ou somar um array de 100.000 números, na GPU.

Na versão mais simples, cada thread chama `atomicAdd(&total, value)`. Uma operação atômica deixa só uma thread por vez mudar um valor na memória. Então as 100.000 threads fazem fila para o mesmo endereço, e uma GPU feita para fazer milhares de coisas ao mesmo tempo as faz uma por uma.

A versão melhor soma primeiro os números de cada workgroup na memória compartilhada. Depois disso, um workgroup precisa de um único atomic. Com grupos de 64 ou 256 threads, há 64 ou 256 vezes menos deles:

```wgsl
@group(0) @binding(0) var<storage, read>       input: array<u32>;
@group(0) @binding(1) var<storage, read_write> total: atomic<u32>;

const GROUP_SIZE: u32 = 64u;
var<workgroup> scratch: array<u32, 64>;

@compute @workgroup_size(64)
fn sum_reduce(
    @builtin(global_invocation_id)  gid: vec3u,
    @builtin(local_invocation_index) li: u32,
) {
    // 1. Proteja o final. Com ceil(N / 64) grupos, o último tem threads
    //    com gid.x >= arrayLength(&input). Elas somam 0 e não retornam,
    //    porque toda thread precisa chegar ao workgroupBarrier() abaixo.
    let n = arrayLength(&input);
    scratch[li] = select(0u, input[gid.x], gid.x < n);
    workgroupBarrier();

    // 2. Redução em árvore com endereçamento sequencial:
    //    stride = 32, 16, 8, 4, 2, 1.
    //    Lanes vizinhas tocam bancos vizinhos da memória compartilhada, então não colidem.
    for (var stride = GROUP_SIZE >> 1u; stride > 0u; stride >>= 1u) {
        if (li < stride) {
            scratch[li] += scratch[li + stride];
        }
        // Fora do if, para que toda thread chegue até ele.
        workgroupBarrier();
    }

    // 3. Só a lane 0 toca a memória global: 1 atomic a cada 64 elementos.
    if (li == 0u) {
        atomicAdd(&total, scratch[0]);
    }
}
```
```plain
Soma uma lista longa de números na placa de vídeo, em equipes de 64 trabalhadores.

1. Cada trabalhador pega um número. No fim da lista pode não sobrar nenhum, e o trabalhador pega um 0. Ele não pode sair cedo, porque a equipe espera por todos em cada ponto de encontro.
2. Metade dos trabalhadores soma o número de um parceiro ao seu. Depois metade dos que sobraram faz o mesmo, e assim por diante. Depois de seis rodadas, o primeiro trabalhador tem a soma dos 64.
3. Só esse trabalhador soma no total geral. Todos os trabalhadores de todas as equipes precisam revezar ali, então ajuda que só um em cada 64 vá até lá.
```

No lado da CPU, arredonde para cima o número de grupos:

```js
// Math.floor(n / 64) deixaria de fora os últimos n % 64 itens.
// Math.ceil cobre todos, e o shader soma 0 para as threads que sobram.
const groups = Math.ceil(n / 64);
pass.dispatchWorkgroups(groups);
```

> [!WARNING] Não faça `return` antes de um `workgroupBarrier()`
> No WGSL, no SPIR-V e no HLSL, toda thread de um workgroup precisa chegar à mesma `workgroupBarrier()`. Se as threads além do fim do array retornarem cedo, o shader falha na validação, ou a GPU trava até o sistema reiniciar o driver (um TDR no Windows).

---

## Escolhendo o tamanho de um workgroup

64 é um tamanho seguro para começar.

- É múltiplo de 32 (warps da NVIDIA, wave32 da RDNA, Apple Silicon) e de 64 (wave64 da AMD GCN e RDNA). Com 33 threads num grupo, 31 das 32 lanes do seu segundo warp não têm nada para fazer.
- Grupos maiores (512 ou 1.024) nem sempre são mais rápidos. Cada núcleo da GPU tem uma quantidade fixa de registradores e de memória compartilhada. Um núcleo da NVIDIA tem 65.536 registradores, ou seja, 256 KB, e 64 KB ou mais de memória compartilhada. Um shader com 1.024 threads que precisa de muitos registradores pode encher um núcleo com um único workgroup. Quando as threads então esperam pela memória de vídeo, cerca de 300–500 ciclos, o núcleo não tem outro grupo para trabalhar.

| Carga de trabalho | Formato bom de workgroup | Por quê |
| --- | --- | --- |
| Partículas, culling, prefix sum (1D) | `(64, 1, 1)` ou `(128, 1, 1)` | Threads vizinhas leem posições vizinhas de um buffer |
| Filtro de imagem, Hi-Z, iluminação por tile (2D) | `(8, 8, 1)` ou `(16, 16, 1)` | As texturas são guardadas em pequenos tiles, então um grupo quadrado lê pixels que estão próximos na memória |
| Volume, ou grade de froxels: a vista da câmera cortada em caixas (3D) | `(4, 4, 4)` | O mesmo em três dimensões, sem passar de 64 threads |

---

## Lendo resultados de volta para a CPU

A GPU roda de 1 a 3 frames atrás da CPU. Uma chamada que espera por um resultado (`ComputeBuffer.GetData`, `buffer_get_data`, ou `await mapAsync()` dentro do loop de frames) para a CPU até que a GPU termine tudo que veio antes. Isso pode custar quase um frame inteiro.

Então mantenha os dados na GPU:

- Partículas: o compute shader escreve posição e velocidade num buffer de storage, e o vertex shader lê o mesmo buffer (`drawIndirect` ou vertex pulling). A CPU nunca toca nele.
- Culling: o compute shader escreve os números das instâncias visíveis e conta-os nos argumentos de um draw indireto. O `DrawIndexedIndirect` lê essa contagem na GPU.
- Quando a CPU precisa de um número, como a quantidade de partículas a mostrar na tela, use 2–3 buffers em sequência (`AsyncGPUReadback`, ou `mapAsync` sem esperar). O número fica então com 2–3 frames de idade.

---

## Quando usar um compute shader

- Use um para muitos milhares de itens independentes cujos resultados ficam na GPU: partículas, culling por frustum e Hi-Z, skinning, grades de tecido e fluido, clusterização de luzes, geração de terreno.
- Use outra coisa para algumas centenas de itens, porque iniciar o trabalho custa mais do que um loop na CPU. O mesmo vale para decisões que a CPU precisa neste frame, como IA e hitboxes. Para um efeito de tela cheia em que cada pixel é independente, um fragment shader é mais simples.
