## Quantas partículas vivas vêm antes desta

Você tem 1.000.000 de partículas e um compute shader que decide quais estão vivas. As vivas deveriam ficar lado a lado num buffer, para que um único indirect draw as desenhe. Cada partícula viva precisa saber onde escrever: o slot dela é o número de partículas vivas antes dela. Esse número, para todos os elementos ao mesmo tempo, é uma ==soma de prefixos==, ou ==scan==.

```text
alive:   1 0 1 1 0 0 1 1
slot:    0 1 1 2 3 3 3 4     exclusive scan: soma de tudo o que vem antes de mim
total:   5
```

Numa CPU isso é um laço de cinco linhas. Numa GPU com dezenas de milhares de threads, parece impossível, porque cada saída depende de todas as entradas antes dela. Dá para fazer, e a compactação de stream, o radix sort, os emissores de partículas em GPU, as listas de luzes, o culling em GPU, a equalização de histograma e a construção de voxels esparsos se apoiam nisso. Em cada um deles, cada thread precisa de um slot de saída próprio, e um scan encontra todos os slots em alguns despachos curtos.

---

## Três maneiras de somar uma linha

O laço simples precisa de `n − 1` somas em `n − 1` passos. Não desperdiça nenhuma soma, e nada roda em paralelo.

A versão de Hillis e Steele é a paralela mais simples. No passo `d`, cada elemento soma o elemento que está `2^d` posições à sua esquerda. Depois de `log2(n)` passos, cada elemento guarda a soma de tudo até ele mesmo, inclusive. São só 20 passos para um milhão de elementos. Mas cada passo toca quase todos os elementos, então o total é cerca de `n × log2(n)` somas, 20 milhões em vez de 1 milhão.

A versão de Blelloch (1990) é eficiente em trabalho, ou seja, precisa de quase tantas somas quanto o laço. Ela trata a linha como a base de uma árvore e percorre essa árvore duas vezes:

1. Up-sweep (redução). Some pares, depois pares de pares, guardando as somas parciais no próprio lugar. O último elemento acaba com o total.
2. Down-sweep. Ponha o último elemento em 0 e desça pela árvore de volta. Cada nó passa o seu valor para o filho esquerdo, e passa `valor + filho esquerdo antigo` para o filho direito.

São `2 × log2(n)` passos e cerca de `2n` somas: o dobro do trabalho do laço, e todos os nós de um nível da árvore rodam em paralelo.

| n = 1.048.576 | Passos (profundidade) | Somas (trabalho) |
| --- | --- | --- |
| Sequencial | 1.048.575 | 1.048.575 |
| Hillis–Steele | 20 | ≈ 19,9 milhões |
| Blelloch | 40 | ≈ 2,1 milhões |

Numa GPU, somas custam banda e energia, e passos custam barreiras. Dentro de um workgroup de 256 threads, as somas extras de Hillis e Steele são baratas, e o código mais simples muitas vezes ganha. Para um milhão de elementos, só uma versão eficiente em trabalho se sustenta.

---

## O scan de Blelloch na CPU

Escreva primeiro o algoritmo na CPU e teste-o contra o laço simples. A versão para GPU usa a mesma aritmética de índices, com uma barreira entre os passos.

```js
// Exclusive Blelloch scan, in place. Works for any length: pads to a power of two.
function blellochScan(input) {
  let n = 1; while (n < input.length) n <<= 1;
  const a = new Uint32Array(n); a.set(input);
  // up-sweep: stride 1, 2, 4, ...
  for (let s = 1; s < n; s <<= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) a[i] += a[i - s];        // every i in this loop runs in parallel
  const total = a[n - 1];
  a[n - 1] = 0;
  // down-sweep: stride n/2, n/4, ..., 1
  for (let s = n >> 1; s >= 1; s >>= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) { const t = a[i - s]; a[i - s] = a[i]; a[i] += t; }
  return { scan: a.subarray(0, input.length), total };
}

function sequentialScan(input) {
  const out = new Uint32Array(input.length); let sum = 0;
  for (let i = 0; i < input.length; i++) { out[i] = sum; sum += input[i]; }
  return { scan: out, total: sum };
}

// test on random sizes, including non-powers of two
for (let trial = 0; trial < 200; trial++) {
  const n = 1 + Math.floor(Math.random() * 5000);
  const v = Uint32Array.from({ length: n }, () => Math.floor(Math.random() * 4));
  const A = blellochScan(v), B = sequentialScan(v);
  if (A.total !== B.total || A.scan.some((x, i) => x !== B.scan[i])) throw new Error('mismatch at n=' + n);
}
console.log('blelloch scan matches the loop');
```
```plain
Transforma uma lista de números em somas acumuladas: cada lugar recebe a soma de tudo o que vem antes dele. Está escrito de modo que muitos workers poderiam dividir o trabalho.

1. Na subida, some os números em pares, depois os pares em pares, até que o último lugar tenha a soma de todos.
2. Guarde esse total de lado, e escreva 0 no lugar dele.
3. Na descida, vá dos grupos maiores para os menores. Em cada grupo, dois lugares trocam de valor e somam. Isso espalha os totais certos pela lista inteira.
4. Para comparar, existe o jeito simples: um número depois do outro. Os dois concordam em 200 listas aleatórias.
```

---

## Um workgroup faz o scan de 512 elementos

Cada thread carrega dois elementos na memória compartilhada, a memória pequena e rápida do seu workgroup. A árvore roda ali, e uma barreira separa cada nível. Este kernel WGSL faz o scan de 512 números por workgroup e escreve o total de cada bloco num segundo buffer:

```wgsl
const N: u32 = 512u;                       // elements per workgroup, 2 per thread
@group(0) @binding(0) var<storage, read>       src:  array<u32>;
@group(0) @binding(1) var<storage, read_write> dst:  array<u32>;
@group(0) @binding(2) var<storage, read_write> sums: array<u32>;   // one total per workgroup
var<workgroup> t: array<u32, 512>;

@compute @workgroup_size(256)
fn scan_block(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let base = wg.x * N;
  let len = arrayLength(&src);
  // load two elements, padding the tail with 0 (never return early: every thread must reach each barrier)
  t[2u * li]      = select(0u, src[base + 2u * li],      base + 2u * li      < len);
  t[2u * li + 1u] = select(0u, src[base + 2u * li + 1u], base + 2u * li + 1u < len);

  // up-sweep
  var offset = 1u;
  for (var d = N >> 1u; d > 0u; d >>= 1u) {
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      t[bi] += t[ai];
    }
    offset <<= 1u;
  }
  // save the block total and clear the root
  if (li == 0u) { sums[wg.x] = t[N - 1u]; t[N - 1u] = 0u; }

  // down-sweep
  for (var d = 1u; d < N; d <<= 1u) {
    offset >>= 1u;
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      let x = t[ai]; t[ai] = t[bi]; t[bi] += x;
    }
  }
  workgroupBarrier();
  if (base + 2u * li      < len) { dst[base + 2u * li]      = t[2u * li]; }
  if (base + 2u * li + 1u < len) { dst[base + 2u * li + 1u] = t[2u * li + 1u]; }
}
```
```plain
O mesmo na placa de vídeo. Um time de 256 trabalhadores cuida de um bloco de 512 números.

1. Cada trabalhador carrega dois números. Passando do fim da lista, ele pega um 0 e fica, porque todo mundo precisa chegar a cada ponto de encontro.
2. Suba, como antes. A cada rodada, metade dos trabalhadores tem o que fazer.
3. Guarde o total do bloco, porque os blocos depois dele precisam saber o que veio antes. Depois, ponha o último lugar em 0.
4. Desça, como antes, e escreva os resultados.
```

A padronagem de índices é a do GPU Gems 3 (Harris, Sengupta e Owens, 2007). Em hardware NVIDIA e AMD, a memória compartilhada é dividida em bancos, e cada banco atende um acesso por vez. Nos níveis mais profundos da árvore, os elementos em uso ficam a uma potência de dois de distância. Muitos deles caem então no mesmo banco, e as threads precisam esperar umas pelas outras. A correção do capítulo deixa um espaço vazio a cada 16 elementos, porque o hardware de 2007 tinha 16 bancos, então threads vizinhas caem em bancos diferentes. Com os 32 bancos de hoje, isso vira `index + (index >> 5)`.

---

## Arrays maiores que um workgroup

Um workgroup consegue fazer o scan do próprio bloco, mas blocos não podem esperar uns pelos outros dentro de um mesmo despacho. A resposta clássica são três despachos:

1. Faça o scan dos blocos. O kernel acima faz o scan de cada bloco sozinho e escreve o total dele em `sums`.
2. Faça o scan dos totais dos blocos. 1.048.576 elementos são 2.048 blocos de 512; mais um workgroup (ou uma chamada recursiva) faz o scan desses 2.048 totais.
3. Some. Cada elemento soma o total escaneado do seu bloco.

O tráfego de memória é o que limita: os dados são lidos duas vezes e escritos duas vezes, cerca de `4n` movimentos de elementos, enquanto uma cópia simples é `2n`. O ==decoupled look-back== de Merrill e Garland (2016) chega a uma passada só. Cada bloco publica o próprio total assim que o tem. Depois ele olha para trás, para os valores que os blocos anteriores publicaram, e os soma, até achar um que já inclua tudo o que veio antes. A implementação deles no CUB chega perto da velocidade de um memcpy dos mesmos dados.

O problema é a portabilidade. No look-back, um bloco espera num laço por um valor que outro bloco ainda vai escrever, então esse outro bloco precisa rodar em algum momento. A CUDA da NVIDIA garante isso. Vulkan, Metal e WebGPU não prometem (o termo para pesquisar é forward progress). Raph Levien (2021) explica por que o look-back não tem garantia de terminar em toda GPU e toda API, e o que é preciso para torná-lo portável. Para código portável, a versão com três despachos é o padrão seguro. Use a passada única onde a plataforma garante o progresso e você mediu o ganho.

---

## Empacotando as partículas vivas

Empacotar é o que se chama compactação de stream. Com um scan exclusivo das flags de "vivo", são duas linhas:

```wgsl
// after scanning alive[] into slot[]
if (alive[i] == 1u) { packed[slot[i]] = particles[i]; }
// the draw count is slot[n-1] + alive[n-1], written straight into the indirect args buffer
```
```plain
Fecha as lacunas numa lista de partículas. Cada partícula viva sabe quantas vivas vêm antes dela, e esse número é o novo lugar dela. Todas podem se mover ao mesmo tempo, porque nenhuma recebe o mesmo lugar.
```

Isso não precisa de atômicos, e a contagem nunca sai da GPU. A ordem é estável: os sobreviventes mantêm a posição relativa entre si, o que importa para a ordenação de transparentes e para o determinismo. O radix sort faz o mesmo para cada dígito: faz o scan dos histogramas de dígitos, e cada chave conhece o seu slot de saída.

---

## Modos de falha

- Confundir inclusive e exclusive. Um scan exclusivo soma tudo o que vem antes de um elemento, e um inclusivo soma também o próprio elemento. A compactação precisa do exclusivo. Com o inclusivo, cada sobrevivente cai um slot à direita demais, o primeiro slot fica vazio e a última escrita passa do fim.
- Retornar antes de uma barreira. Uma thread que pula `workgroupBarrier()` porque passou do fim do array deixa o grupo inteiro indefinido; em alguns drivers, trava. Complete com zeros, como acima.
- Estouro. Contagens de 32 bits estouram depois de 4,29 bilhões. Somas de tamanhos em bytes chegam lá antes das contagens. Use 64 bits, ou conte numa unidade maior que o byte.
- Ler resultados na CPU. Mapear `total` de volta para JavaScript ou C++ no mesmo frame trava o pipeline. Escreva-o num buffer de argumentos indiretos.
- Memória compartilhada demais. 512 valores `u32` são 2 KB, cabem em qualquer lugar. 1.024 valores `vec4` ou 4.096 valores `u32` já enchem os 16 KB que o WebGPU garante. Blocos grandes também significam que menos workgroups cabem num núcleo ao mesmo tempo.

---

## Fontes

- Guy E. Blelloch, *Prefix Sums and Their Applications*, relatório técnico da CMU, 1990: https://www.cs.cmu.edu/~guyb/papers/Ble93.pdf
- Mark Harris, Shubhabrata Sengupta, John D. Owens, *Parallel Prefix Sum (Scan) with CUDA*, GPU Gems 3, capítulo 39, 2007: https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda
- Duane Merrill, Michael Garland, *Single-pass Parallel Prefix Scan with Decoupled Look-back*, relatório técnico da NVIDIA, 2016: https://research.nvidia.com/publication/2016-03_single-pass-parallel-prefix-scan-decoupled-look-back
- Raph Levien, *Prefix sum on portable compute shaders*, 2021: https://raphlinus.github.io/gpu/2021/11/17/prefix-sum-portable.html
