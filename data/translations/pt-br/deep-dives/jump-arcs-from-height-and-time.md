## Por que ajustar a gravidade à mão nunca converge

Um pulo sob gravidade constante tem dois números físicos: a ==velocidade de decolagem== v₀ e a ==gravidade== g. Um designer pensa em dois números diferentes: até que altura (em blocos) e quanto tempo até o topo (em segundos). Cada número físico muda os dois números de design ao mesmo tempo:

- A altura do pico é h = v₀² / 2g.
- O tempo até o pico é tₐ = v₀ / g.

Aumente a gravidade em 30% para deixar o pulo mais "ágil", e a altura cai para 77% do que era. Aumente a velocidade de decolagem para corrigir a altura, e o tempo até o topo volta a crescer. Cada plataforma do nível foi feita para a altura antiga, então o nível quebra enquanto a equipe corre atrás da sensação. A palestra "Building a Better Jump", de Kyle Pittman na GDC 2016, encerra esse ciclo invertendo as equações.

## A forma fechada

Pegue as duas equações acima e isole os números físicos:

```text
de tₐ = v₀ / g:            v₀ = g · tₐ
substituindo em h = v₀²/2g: h = g · tₐ² / 2
logo:                      g  = 2h / tₐ²
                           v₀ = 2h / tₐ
```

Agora o designer define a ==altura do pulo== h e o ==tempo até o ápice== tₐ, e o código deriva o resto. Com blocos de 24 pixels, um pulo de 3,5 blocos (84 px) que atinge o pico em 0,36 s dá:

| Valor | Fórmula | Resultado |
| --- | --- | --- |
| Gravidade | 2h / tₐ² | 1296 px/s² |
| Velocidade de decolagem | 2h / tₐ | 467 px/s |

Esses são os números que o cabeçalho da demo da lição mostra.

### Projetar pela distância em vez do tempo

Designers de nível costumam pensar em vãos, não em segundos. Se o personagem corre com velocidade horizontal constante vₓ e o ápice deve acontecer depois de uma distância horizontal xₕ, então tₐ = xₕ / vₓ, e:

```text
g  = 2h · vₓ² / xₕ²
v₀ = 2h · vₓ / xₕ
```

A palestra de Pittman usa essa forma, porque deixa um designer dizer "3 blocos de altura por 4 de largura" e obter um pulo que vence exatamente aquele vão na velocidade máxima de corrida.

## Quedas mais rápidas: a segunda gravidade

Uma parábola simétrica sobe e desce no mesmo tempo, e os jogadores leem a descida longa como flutuante. A maioria dos platformers modernos usa uma ==gravidade de queda== mais forte quando a velocidade aponta para baixo: g_queda = m · g, com m entre 1,5 e 3.

A subida não muda, então a altura e o tempo até o ápice continuam valendo. A queda de uma altura h leva:

```text
h = (m·g) · t_queda² / 2   →   t_queda = tₐ / √m
```

Com m = 1,8, o pulo do exemplo cai em 0,36 / 1,342 = 0,268 s, e o pulo inteiro em chão plano leva 0,628 s em vez de 0,72 s. A velocidade de aterrissagem sobe pelo mesmo fator √m, de 467 para 626 px/s, o que vale saber antes de adicionar um tremor de aterrissagem ligado à velocidade do impacto.

O alcance horizontal também muda: com uma velocidade de corrida de 190 px/s, o pulo em chão plano cobre 190 × 0,628 ≈ 119 px, um pouco menos de 5 blocos. Dimensione seus vãos por esse número, não pelo arco simétrico.

## Altura variável: o pulinho

Os jogadores esperam que um toque dê um pulinho e que segurar dê o pulo completo. Duas formas comuns de fazer isso:

1. **Corte de velocidade.** Quando o botão é solto durante a subida, multiplique a velocidade para cima por um fator c (0,3 a 0,5), uma vez só. A subida restante é (c·v)² / 2g, então soltar já no primeiro quadro dá um pulinho mínimo de cerca de c² · h. Com c = 0,45 isso são 20% da altura total, 17 px no exemplo.
2. **Gravidade extra enquanto não se segura.** Aplique uma gravidade maior durante a subida quando o botão está solto. Pittman cobre essa versão; ela dá uma curva mais suave e a mesma ideia de altura mínima.

Aplique o corte uma vez por pulo: um corte que roda a cada quadro com o botão solto transforma todo pulinho em uma parada no ar. A gravidade extra é o oposto, e atua em cada passo da subida enquanto o botão está solto.

Celeste acrescenta mais uma variação: enquanto o botão é segurado perto do topo do pulo, a gravidade cai pela metade, dando um pequeno tempo suspenso que facilita aterrissagens precisas (Maddy Thorson descreve isso em "Celeste & Forgiveness").

## O integrador decide se a sua fórmula é verdadeira

As fórmulas supõem tempo contínuo. Os jogos avançam o tempo em fatias, e a ordem das duas linhas de atualização muda a altura que você de fato alcança. Aqui está um experimento executável (Node.js):

```js
// Jump tuned by height and time to apex (y points up). Run: node jump.js
function jumpFrom(height, timeToApex) {
  return { gravity: (2 * height) / (timeToApex * timeToApex), launch: (2 * height) / timeToApex };
}

// one fixed step; method: 'euler' (position first), 'semi' (velocity first), 'exact'
function step(body, dt, J, method, fallMultiplier = 1) {
  const g = body.vy > 0 ? J.gravity : J.gravity * fallMultiplier;
  if (method === 'euler') { body.y += body.vy * dt; body.vy -= g * dt; }
  else if (method === 'semi') { body.vy -= g * dt; body.y += body.vy * dt; }
  else { body.y += body.vy * dt - 0.5 * g * dt * dt; body.vy -= g * dt; }
}

function measureApex(J, hz, method) {
  const dt = 1 / hz, body = { y: 0, vy: J.launch };
  let top = 0;
  for (;;) {
    step(body, dt, J, method);
    top = Math.max(top, body.y);
    if (body.vy < 0 && body.y < top) return top;
  }
}

const J = jumpFrom(84, 0.36); // 3.5 tiles of 24 px, 360 ms to the top
for (const method of ['euler', 'semi', 'exact'])
  console.log(method.padEnd(6), [30, 60, 144].map((hz) => `${hz} Hz: ${measureApex(J, hz, method).toFixed(2)} px`).join('   '));
```
```plain
Transforma dois desejos de um designer em gravidade e velocidade de decolagem: até que altura o pulo vai, e quanto tempo leva para chegar lá. Depois testa três formas de mover o jogador.

1. O pulo deve ter 84 pixels de altura e levar 0,36 segundo até o topo. Duas fórmulas curtas dão a gravidade e a velocidade de decolagem.
2. Mova o jogador em passos pequenos, de três jeitos: primeiro a posição, primeiro a velocidade, ou com a fórmula exata para um corpo em queda.
3. Meça o topo do pulo a 30, 60 e 144 passos por segundo. As duas primeiras formas dão uma altura diferente a cada vez. A exata nunca fica mais de 0,03 pixel longe.
```

Saída:

```text
euler  30 Hz: 91.89 px   60 Hz: 87.93 px   144 Hz: 85.62 px
semi   30 Hz: 76.34 px   60 Hz: 80.15 px   144 Hz: 82.38 px
exact  30 Hz: 83.97 px   60 Hz: 83.97 px   144 Hz: 84.00 px
```

O erro também tem forma fechada. Com ==Euler semi-implícito== (velocidade primeiro, o integrador mais comum em jogos), depois de n passos de tamanho dt a altura fica abaixo da curva verdadeira em g·dt·t/2. No ápice, isso é

```text
erro = g · dt · tₐ / 2 = h · dt / tₐ
```

então o erro relativo é dt / tₐ: 4,6% a 60 Hz para uma subida de 0,36 s, 9,3% a 30 Hz. Os números medidos acima ficam um pouco mais perto de 84 px porque a amostra mais alta cai logo depois do ápice verdadeiro. O Euler explícito (posição primeiro) passa do alvo na mesma medida. Um erro de 4 pixels basta para um pulo não vencer uma plataforma que o designer construiu a partir da fórmula.

Duas correções, use as duas:

1. **Integre a aceleração constante de forma exata**: y += v·dt − ½·g·dt², depois v −= g·dt. Para gravidade constante isso não tem erro nenhum; os 0,03 px pequenos que sobram na saída são apenas o ápice caindo entre duas amostras.
2. **Avance a física em taxa fixa** (veja a lição de passo de tempo fixo), para que o pulo seja igual em todas as máquinas. Se você precisar usar Euler, compense derivando g e v₀ para o integrador discreto, mas a atualização exata é mais simples.

## Lista de falhas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| A altura do pulo muda a 30 e a 144 fps | Integração de Euler com passo de tempo variável | Atualização exata de aceleração constante em passo fixo |
| O designer muda a "agilidade" e as plataformas quebram | Gravidade e velocidade de decolagem ajustadas separadamente | Exponha h e tₐ, derive g e v₀ |
| O pulinho flutua no ar | Corte de velocidade aplicado a cada quadro com o botão solto | Aplique o corte uma vez por pulo |
| O pulo parece flutuante mesmo com subida rápida | Mesma gravidade na descida | Multiplicador de queda de 1,5 a 3 |
| Pulos longos ultrapassam vãos depois de adicionar gravidade de queda | Vãos dimensionados para o arco simétrico | Recalcule o alcance com t_queda = tₐ / √m |
| Pulo de coyote atinge outra altura | O pulo de coyote começa com uma velocidade para baixo que sobrou | Defina vy = v₀ no pulo, nunca some a ele |

## Fontes

- Kyle Pittman, "Math for Game Programmers: Building a Better Jump", GDC 2016: https://www.gdcvault.com/play/1023148/Math-for-Game-Programmers-Building
- Maddy Thorson, "Celeste & Forgiveness", 2020: https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html
- Mark Brown, Platformer Toolkit (ajuste de pulo jogável), 2022: https://gmtk.itch.io/platformer-toolkit
- Steve Swink, *Game Feel* (2008), estudo de caso da gravidade de subida e de queda de Super Mario Brothers.
