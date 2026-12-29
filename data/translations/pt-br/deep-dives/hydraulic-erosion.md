## Por que o terreno de ruído parece falso

Ruído fractal dá montanhas em uma linha de código, e qualquer pessoa que já fez trilha percebe que estão erradas. O ruído é ==estatisticamente igual em todo lugar==: cada encosta é tão áspera quanto todas as outras, picos e vales têm a mesma forma de cabeça para baixo, e nada se conecta. O terreno real é moldado pela água. A chuva escorre morro abaixo, junta-se em canais, corta vales que se ramificam como árvores, e deposita o que carregava onde a encosta se achata. Por isso os fundos de vale são lisos e há leques de sedimento espalhados na base de cada ravina.

Você não precisa de dinâmica de fluidos para conseguir a maior parte disso. Precisa de algumas centenas de milhares de gotas imaginárias, cada uma seguindo a encosta por algumas dezenas de passos, pegando solo quando acelera e largando quando desacelera. Isso é ==erosão por gotas==, o método de partículas que Hans Theobald Beyer descreveu na tese de 2015, e que a implementação em Unity de Sebastian Lague, muito copiada, e o pequeno programa em C `erodr`, de Henrik Glass, seguem.

---

## O modelo em cinco regras

Cada gota carrega quatro números: uma direção, uma ==velocidade==, uma quantidade de ==água== e uma quantidade de ==sedimento==. Ela começa em um ponto aleatório com velocidade 1, água 1 e sem sedimento, e então repete até 30 passos:

1. **Vire para baixo.** Leia o gradiente de altura na posição da gota (bilinear, a partir das quatro células em volta). Nova direção = direção antiga × inércia − gradiente × (1 − inércia), normalizada. Uma inércia de 0,05 faz a água seguir sobretudo a encosta, mas sem zigue-zague a cada elevação.
2. **Ande uma célula** nessa direção e meça a variação de altura `dh` (negativa significa descida).
3. **Calcule a capacidade.** Uma gota rápida e cheia, descendo uma encosta íngreme, pode carregar mais: `capacity = max(−dh × speed × water × 4, 0.01)`. O piso pequeno impede que uma gota em terreno plano despeje tudo de uma vez.
4. **Erode ou deposite.** Se a gota carrega mais que a capacidade, ou acabou de subir para dentro de um buraco, ela deposita: no buraco até a profundidade dele, senão 30% do excesso. Caso contrário, erode 30% da capacidade sobrando, espalhado por um ==pincel== de células dentro de um raio de 3, e nunca mais que `−dh`, para que não cave um buraco mais fundo que a queda que acabou de fazer.
5. **Atualize velocidade e água.** Descer converte altura em velocidade: `speed = sqrt(speed² − dh × gravity)`. Depois, 1% da água evapora, o que reduz aos poucos a capacidade, então gotas antigas largam a carga.

É esse o modelo inteiro. Cada regra existe para evitar um artefato específico, que as falhas abaixo medem.

---

## O programa completo

Ele roda como está com `node erode.mjs` (sem pacotes). Gera um mapa de altura fBm de 256 × 256 com alturas entre cerca de 0 e 1, depois erode em três lotes e mostra o que mudou.

```js
// Droplet hydraulic erosion (after Hans Theobald Beyer, 2015). Run: node erode.mjs
const N = 256;                       // map is N x N height samples
const P = {
  inertia: 0.05,      // 0 = water follows the slope exactly, 1 = never turns
  capacity: 4,        // sediment a fast, full droplet can carry per unit of drop
  minCapacity: 0.01,  // keeps flat areas from depositing everything at once
  erodeRate: 0.3, depositRate: 0.3,
  evaporate: 0.01, gravity: 4,
  lifetime: 30,       // steps before a droplet gives up
  radius: 3,          // erosion brush radius in cells
};

// --- a seeded PRNG so every run is identical ---
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// --- starting terrain: value-noise fBm, 6 octaves, heights roughly 0..1 ---
function fbm(seed) {
  const r = mulberry32(seed), G = 257, lat = new Float32Array(G * G).map(() => r());
  const val = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const s = (t) => t * t * (3 - 2 * t), a = lat[(yi % G) * G + (xi % G)], b = lat[(yi % G) * G + ((xi + 1) % G)],
      c = lat[((yi + 1) % G) * G + (xi % G)], d = lat[((yi + 1) % G) * G + ((xi + 1) % G)];
    return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy); };
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let f = 4 / N, amp = 0.5, sum = 0;
    for (let o = 0; o < 6; o++) { sum += amp * val(x * f + o * 17, y * f + o * 31); f *= 2; amp *= 0.5; }
    h[y * N + x] = sum;
  }
  return h;
}

// --- erosion brush: weights for every cell within the radius, summing to 1 ---
const brush = [];
{ let total = 0;
  for (let dy = -P.radius; dy <= P.radius; dy++) for (let dx = -P.radius; dx <= P.radius; dx++) {
    const d = Math.hypot(dx, dy); if (d <= P.radius) { const w = 1 - d / P.radius; brush.push([dx, dy, w]); total += w; } }
  brush.forEach((b) => { b[2] /= total; }); }

// height and gradient at a fractional position, by bilinear interpolation of the 4 cells around it
function sample(h, x, y) {
  const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, i = cy * N + cx;
  const nw = h[i], ne = h[i + 1], sw = h[i + N], se = h[i + N + 1];
  return { height: nw * (1 - u) * (1 - v) + ne * u * (1 - v) + sw * (1 - u) * v + se * u * v,
    gx: (ne - nw) * (1 - v) + (se - sw) * v, gy: (sw - nw) * (1 - u) + (se - ne) * u };
}

function erode(h, drops, seed) {
  const r = mulberry32(seed); let moved = 0;
  for (let k = 0; k < drops; k++) {
    let x = r() * (N - 2), y = r() * (N - 2), dx = 0, dy = 0, speed = 1, water = 1, sediment = 0;
    let lastX = Math.floor(x), lastY = Math.floor(y);
    for (let step = 0; step < P.lifetime; step++) {
      const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, cell = cy * N + cx;
      lastX = cx; lastY = cy;
      const s = sample(h, x, y);
      // 1. turn toward downhill, keeping some of the old direction
      dx = dx * P.inertia - s.gx * (1 - P.inertia); dy = dy * P.inertia - s.gy * (1 - P.inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break;
      dx /= len; dy /= len; x += dx; y += dy;            // move exactly one cell
      if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) break;
      // 2. how far did we drop? (negative = downhill)
      const dh = sample(h, x, y).height - s.height;
      // 3. a fast, full droplet going steeply downhill can carry more
      const cap = Math.max(-dh * speed * water * P.capacity, P.minCapacity);
      if (sediment > cap || dh > 0) {
        // deposit: fill the pit we climbed into, or drop the excess, at the old position (bilinear)
        const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - cap) * P.depositRate;
        sediment -= amt;
        h[cell] += amt * (1 - u) * (1 - v); h[cell + 1] += amt * u * (1 - v);
        h[cell + N] += amt * (1 - u) * v; h[cell + N + 1] += amt * u * v;
      } else {
        // erode: never dig deeper than the drop itself, or the droplet carves a hole behind it
        const amt = Math.min((cap - sediment) * P.erodeRate, -dh);
        for (const [bx, by, w] of brush) {
          const tx = cx + bx, ty = cy + by; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
          const j = ty * N + tx, take = Math.min(h[j], amt * w);
          h[j] -= take; sediment += take; moved += take;
        }
      }
      // 4. speed from the drop (energy), water evaporates
      speed = Math.sqrt(Math.max(0, speed * speed - dh * P.gravity));
      water *= 1 - P.evaporate;
    }
    // 5. a dying droplet puts its load down, spread like the brush, so no soil vanishes
    for (const [bx, by, w] of brush) {
      const tx = lastX + bx, ty = lastY + by;
      if (tx >= 0 && ty >= 0 && tx < N && ty < N) h[ty * N + tx] += sediment * w;
    }
  }
  return moved;
}

// --- measure ---
const pits = (h) => { let n = 0; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
  const i = y * N + x, c = h[i]; let pit = true;
  for (const j of [i - 1, i + 1, i - N, i + N, i - N - 1, i - N + 1, i + N - 1, i + N + 1]) if (h[j] <= c) pit = false;
  if (pit) n++; } return n; };
const mean = (h) => h.reduce((s, v) => s + v, 0) / h.length;
const h = fbm(7);
console.log(`start: mean height ${mean(h).toFixed(4)}, ${pits(h)} pits`);
let done = 0;
for (const target of [10000, 40000, 100000]) {
  const t = performance.now(); const moved = erode(h, target - done, target); done = target;
  console.log(`${target} droplets: +${(performance.now() - t).toFixed(0)} ms, eroded ${moved.toFixed(0)} units, mean height ${mean(h).toFixed(4)}, ${pits(h)} pits`);
}
```
```plain
Deixa até 100.000 gotas de chuva descerem uma montanha aleatória, uma depois da outra. Juntas, elas esculpem os vales.

1. Uma gota cai em algum lugar e rola morro abaixo, uma célula por vez, por no máximo 30 passos.
2. Uma gota rápida numa encosta íngreme pode carregar muito solo. Enquanto tem espaço, ela tira um pouco de todas as células em volta.
3. Quando desacelera ou precisa subir, ela carrega demais e deixa parte para trás.
4. Ela ganha velocidade ao cair, e seca aos poucos.
5. No fim, deixa o que ainda carrega. Assim o solo se move, mas nada desaparece.
6. A última parte mede a montanha depois de 10.000, 40.000 e 100.000 gotas.
```

Saída de uma execução (os números dependem só das sementes, então se repetem exatamente):

| Gotas até agora | Solo erodido neste lote | Altura média | Buracos (células mais baixas que todos os 8 vizinhos) |
| --- | --- | --- | --- |
| 0 | – | 0,5256 | 595 |
| 10.000 | 433 unidades | 0,5255 | 732 |
| 40.000 | 894 unidades | 0,5254 | 563 |
| 100.000 | 1.322 unidades | 0,5252 | 516 |

Uma "unidade" é uma célula de altura 1, então 100.000 gotas moveram cerca de 2.650 células de solo das encostas para os vales, enquanto a altura média ficou a menos de 0,1% do ponto de partida. Em uma CPU de desktop sem carga, o Node de uma thread rodou as 100.000 gotas em menos de um segundo; com o computador ocupado, a mesma execução levou vários segundos, então meça na sua máquina.

> [!NOTE] O custo cresce com as gotas, não com o tamanho do mapa
> Cada gota faz no máximo 30 passos, e cada passo de erosão toca as 29 células do pincel. O trabalho é cerca de `gotas × 30 × 29` atualizações de célula, qualquer que seja o tamanho do mapa. Para manter o mesmo visual em um mapa quatro vezes maior, use quatro vezes mais gotas.

---

## Falhas medidas

Cada linha muda uma regra do programa acima e roda de novo as mesmas 100.000 gotas com as mesmas sementes.

| Variante | Solo erodido | Altura média depois | Buracos depois | O que se vê |
| --- | --- | --- | --- | --- |
| O programa acima | 2.649 | 0,5252 | 516 | Canais ramificados, fundos de vale lisos |
| Gotas morrem ainda carregando sedimento (sem a regra 5) | 2.827 | **0,5020** | 148 | O mapa inteiro afunda 4,5%; o solo sai do mundo |
| Gota morrendo despeja a carga em uma célula | 6.514 | 0,5256 | **3.162** | A massa se mantém, mas o mapa fica coberto de espinhos e buracos |
| Sinal da velocidade invertido (`speed² + dh × gravity`) | 2.249 | 0,5253 | 488 | As gotas desaceleram descendo; 15% menos erosão, canais mais rasos |

(Os totais erodidos são a soma dos três lotes.)

### 1. Sedimento que some

Uma gota que chega ao limite de 30 passos, ou que sai pela borda, ainda carrega sedimento. Se você o descarta, cada gota tira um pouco de solo do mundo. Com 100.000 gotas, a altura média caiu de 0,5256 para 0,5020. Em um cozimento longo isso aplaina o mapa inteiro e faz os lagos drenarem. Espalhe o resto com o pincel (regra 5 no código).

### 2. Espinhos por depósito pontual

Jogar todo o resto em uma única célula mantém a massa, mas cria um espinho fino, e as gotas seguintes erodem em volta dele e deixam buracos: 3.162 buracos em vez de 516. Tudo o que você acrescenta ao mapa deve ser espalhado por uma área, do mesmo jeito que tudo o que você tira.

### 3. Um erro de sinal na atualização da velocidade

`dh` é negativo na descida. Escrever `speed² + dh × gravity` faz as gotas perderem velocidade descendo e ganharem subindo para fora dos buracos, o que é ao contrário. Não trava e o mapa ainda parece erodido, então é fácil de enviar: a versão em Unity, muito copiada, calcula `deltaHeight = newHeight − oldHeight` e depois `speed = Sqrt(speed² + deltaHeight × gravity)` (`Erosion.cs`, linha 124 no momento da escrita). Limite também o valor dentro da raiz quadrada a 0, ou uma gota que sobe de um buraco fundo produz NaN e contamina cada célula que toca. Verifique registrando a velocidade de uma gota numa encosta reta: ela precisa subir.

### 4. Cavar mais fundo que a queda

Sem o limite `min(…, −dh)` da regra 4, uma gota numa encosta suave pode tirar mais solo que a altura que acabou de perder, e deixar um buraco para trás, no qual a próxima gota cai. Com um pincel de raio 3, o limite quase nunca dispara (removê-lo aumentou o total erodido em cerca de 3% aqui, 2.732 contra 2.649), mas com um pincel de 1 célula é ele que impede o mapa de se encher de buracos. Mantenha; custa um `min`.

### 5. Bordas e paralelismo

Gotas que começam perto de uma borda saem por ela, então as células mais externas erodem menos. Gere uma margem e recorte-a. Na GPU, milhares de gotas rodam em paralelo, e duas podem escrever na mesma célula na mesma passagem. Ou use somas atômicas em um buffer de altura inteiro, ou aceite as atualizações perdidas como um pouco de ruído extra e confira se a altura média ainda se sustenta.

---

## Gotas ou uma grade?

A erosão por gotas é simples e faz canais nítidos e ramificados, mas cada gota é sequencial e o resultado depende da ordem das gotas. A outra família guarda água e sedimento em uma ==grade== e resolve o fluxo de águas rasas entre células vizinhas: o método de GPU de Mei, Decaudin e Hu, de 2007, é o ponto de partida usual. Ele paraleliza perfeitamente, simula água parada e rios, e dá vales mais suaves e largos, ao custo de mais memória e mais parâmetros. Para um jogo, uma divisão comum é erosão em grade no cozimento offline do mundo e algumas milhares de gotas em tempo de execução, quando o jogador deforma o terreno.

De qualquer forma, a erosão é ==um cozimento, não um quadro==: rode no editor ou na geração do mundo, guarde o resultado, e nunca no laço do jogo, a menos que o chão realmente mude.

---

## Quando usar

- Use em qualquer heightmap de ruído que os jogadores vão ver de cima ou atravessar: vales e leques de sedimento parecem "reais" de imediato.
- Rode em uma resolução de 1 a 4 m por célula. Mais fino que isso, os canais parecem arranhões; mais grosso, eles somem.
- Deixe de lado para mundos estilizados cuja legibilidade depende de formas limpas, e para mapas pequenos o bastante para esculpir à mão.

## Fontes

- Hans Theobald Beyer, [*Implementation of a method for hydraulic erosion*](https://ardordeosis.github.io/implementation-of-a-method-for-hydraulic-erosion/thesis-beyer.pdf), tese de 2015: o modelo de gotas acima.
- Henrik Glass, [erodr](https://github.com/henrikglass/erodr): uma pequena implementação em C do algoritmo de Beyer.
- Sebastian Lague, [Hydraulic-Erosion](https://github.com/SebLague/Hydraulic-Erosion), 2019: uma versão em Unity C# com os mesmos parâmetros padrão usados acima (inércia 0,05, capacidade 4, erosão e deposição 0,3, evaporação 0,01, gravidade 4, 30 passos, raio 3).
- F. Kenton Musgrave, Craig E. Kolb e Robert S. Mace, *The synthesis and rendering of eroded fractal terrains*, SIGGRAPH 1989, [doi:10.1145/74333.74337](https://doi.org/10.1145/74333.74337): a primeira erosão de terreno fractal em computação gráfica.
- Xing Mei, Philippe Decaudin e Bao-Gang Hu, [Fast Hydraulic Erosion Simulation and Visualization on GPU](https://inria.hal.science/inria-00402079), Pacific Graphics 2007: a alternativa em grade.
