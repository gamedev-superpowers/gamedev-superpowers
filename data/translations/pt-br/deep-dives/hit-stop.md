## Hit stop e o orçamento de 100 ms

Um golpe de espada em um jogo de ação é rápido: a lâmina cruza o inimigo em dois ou três quadros. A 60 fps isso dá de 33 a 50 ms, e o quadro em que as duas coisas se tocam dura 17 ms. O ==hit stop== (também chamado de hit-lag ou hit pause) mantém o atacante e o alvo parados no momento do contato, para que o jogador consiga ver o golpe. Masahiro Sakurai abriu a série de vídeos sobre design de jogos com ele. Jonasson e Purho usam o mesmo truque na palestra "Juice It or Lose It" para dar peso à bola de um jogo de breakout.

Enquanto o congelamento roda, o personagem do jogador não responde. Por isso cada congelamento é pago com um ==orçamento de latência==, o tempo que pode passar antes de o jogador notar uma espera.

### De onde vêm os 100 ms

Jakob Nielsen fixa o limite em cerca de 0,1 s. Até aí, uma resposta parece imediata. Depois disso, as pessoas percebem que estão esperando. Jogos rápidos já gastam parte desse tempo antes de qualquer hit stop:

| Etapa | Custo aproximado a 60 fps (meça o seu) |
| --- | --- |
| Leitura de entrada e atualização do jogo | 8 a 17 ms |
| Fila de renderização e exibição | 17 a 33 ms |
| Varredura do monitor e resposta do pixel | 5 a 15 ms |
| Tudo isso, antes de o jogo reagir | 30 a 65 ms |

O congelamento soma ao tempo até o atacante poder agir de novo. Com 50 ms para as etapas acima e um congelamento de 120 ms, o próximo ataque começa pelo menos 170 ms depois do golpe, mesmo que o botão tenha sido apertado na hora certa. Por isso os congelamentos são curtos, e golpes leves ganham congelamentos menores que os pesados:

| Golpe | Congelamento | Quadros a 60 fps |
| --- | --- | --- |
| Soco leve, golpes rápidos | 0 a 50 ms | 0 a 3 |
| Ataque normal | 60 a 80 ms | 4 a 5 |
| Golpe pesado ou de finalização | 100 a 120 ms | 6 a 7 |
| Momento de aparada ou nocaute | até 200 ms, uma vez | 12 |

Os longos são para momentos em que o jogador não deve agir de qualquer forma, como o fim de uma luta.

### Regra 1: congele só os lutadores

A primeira ideia costuma ser zerar a escala de tempo global. Aí tudo o que usa tempo escalado para: o temporizador que deveria encerrar o congelamento, o buffer de entrada, o tremor da câmera, as partículas e a interface. Dê a cada lutador uma ==pausa local==, e deixe tudo o que é só efeito visual rodar em tempo real:

- Congelados: a animação, o movimento e os temporizadores de ataque do atacante e do alvo.
- Rodando: entrada, partículas, som, tremor da câmera, a interface e, se quiser, os outros personagens.
- Rodando só no alvo: um tremor de um ou dois pixels, para que ninguém confunda o congelamento com uma travada.

### Regra 2: vale o congelamento mais longo, até um limite

Uma escopeta que acerta oito chumbinhos no mesmo quadro não deve congelar oito vezes. Combine os congelamentos com `max(atual, novo)`, nunca somando, e defina um limite máximo. Um ataque que acerta muitas vezes ou em área larga então parece tão pesado quanto o seu golpe mais forte, e o jogo não trava.

### Regra 3: um aperto guardado não pode envelhecer durante o congelamento

Um jogador que acerta um golpe e aperta o próximo ataque durante o congelamento espera que ele saia. Se o buffer envelhece em tempo real, um congelamento de 120 ms come quase todo um buffer de 150 ms, e o aperto já sumiu quando o primeiro ataque termina. Deixe o buffer envelhecer no relógio do próprio lutador, que para durante o congelamento. Ou alongue o buffer pelo tamanho do congelamento.

### Um script com as três regras

Este script em Node.js aplica as três regras, e mostra o que dá errado quando o buffer envelhece em tempo real:

```js
// Hit stop as a per-fighter local pause. Run: node hitstop.js
const STEP = 1 / 60;
const MAX_PAUSE = 0.12;          // budget cap for any single freeze, in seconds
const BUFFER = 0.15;             // how long a press is remembered
const ATTACK = 0.20;             // attack length on the fighter's own clock

function fighter(bufferClock) {
  return { bufferClock, pause: 0, t: 0, attackT: -1, buffered: null, bufferAge: 0, shake: 0, log: [] };
}

// strength 0..1 -> 50..120 ms; overlapping hits keep the longest pause, never the sum
function applyHitStop(f, strength) {
  f.pause = Math.min(MAX_PAUSE, Math.max(f.pause, 0.05 + 0.07 * strength));
  f.shake = Math.max(f.shake, 2 + 4 * strength);   // pixels of tremble, drawn on real time
}

function update(f, realDt, pressed) {
  if (pressed) { f.buffered = pressed; f.bufferAge = 0; }   // input is read every frame
  f.shake = Math.max(0, f.shake - realDt * 40);           // cosmetic effects never pause
  const frozen = f.pause > 0;
  if (f.buffered && (f.bufferClock === 'real' || !frozen) && (f.bufferAge += realDt) > BUFFER) f.buffered = null;
  if (frozen) { f.pause = Math.max(0, f.pause - realDt); return; }
  f.t += realDt;                                          // the fighter's local clock
  if (f.attackT >= 0 && (f.attackT += realDt) > ATTACK) f.attackT = -1;
  if (f.attackT < 0 && f.buffered) { f.log.push(`${f.buffered} at ${Math.round(f.t * 1000)} ms`); f.attackT = 0; f.buffered = null; }
}

// a heavy hit lands on frame 8; the player presses the next attack two frames into the freeze
for (const clock of ['real', 'local']) {
  const hero = fighter(clock);
  update(hero, STEP, 'slash1');
  for (let i = 0; i < 40; i++) {
    if (i === 8) applyHitStop(hero, 1);
    update(hero, STEP, i === 10 ? 'slash2' : null);
  }
  console.log(`buffer on ${clock} time: ${hero.log.join(', ')}`);
}

// a shotgun lands 8 pellets in one frame
const target = fighter('local');
for (let k = 0; k < 8; k++) applyHitStop(target, 0.3);
console.log(`8 pellets: pause ${Math.round(target.pause * 1000)} ms (summing would give ${Math.round(8 * (0.05 + 0.07 * 0.3) * 1000)} ms)`);
```
```plain
Congela um lutador por um instante quando um golpe acerta. Isso faz o golpe parecer pesado. Todo o resto continua.

1. Um golpe define uma pausa de 50 a 120 ms, conforme a força. Se vários golpes acertam juntos, vale a mais longa. Elas nunca são somadas.
2. Durante a pausa, o relógio desse lutador fica parado. O tremor continua.
3. Os apertos de botão continuam sendo lidos durante a pausa, e são lembrados por 150 ms.
4. O teste toca os mesmos dois apertos duas vezes. Se a memória acaba durante a pausa, o segundo ataque se perde. Se a memória pausa junto com o lutador, o ataque sai.
```

Saída:

```text
buffer on real time: slash1 at 17 ms
buffer on local time: slash1 at 17 ms, slash2 at 233 ms
8 pellets: pause 71 ms (summing would give 568 ms)
```

Com o buffer em tempo real, o segundo golpe se perde. O jogador apertou na hora certa e o jogo ignorou, o que dá a impressão de que os controles estão quebrados. Com o buffer no relógio do lutador, ele sai no primeiro quadro depois que o primeiro ataque termina. A escopeta congela por 71 ms, enquanto somar daria mais de meio segundo.

### Quando o hit stop atrapalha, e o que mais mostra um impacto

O hit stop é uma entre várias formas de mostrar um impacto, e não serve para todo jogo com combate corpo a corpo:

- Lutas guiadas por momento e física, como golpes direcionais, combate montado ou lâminas que empurram umas contra as outras. Os jogadores acompanham a arma por todo o golpe. Uma pausa no meio dificulta julgar distâncias e parece lag.
- Lutas rápidas contra multidões, em que um golpe amplo toca alguém a cada poucos quadros. Os congelamentos quebram o ritmo do movimento.
- Jogos online competitivos, quando a conexão faz o congelamento mudar o tempo de uma aparada ou de uma esquiva para um jogador mais do que para o outro.
- VR. Um jogo não consegue congelar a mão real do jogador, então a arma se soltaria dela.

Quatro outras coisas dão peso a um golpe sem tirar o controle do jogador. Olhe para elas primeiro:

1. O movimento do atacante. Uma preparação clara, um golpe rápido e uma recuperação que não pode ser pulada mostram peso antes de qualquer contato (`attack-phases-and-cancel-windows`, `timing-and-spacing`).
2. A reação do alvo. Um sobressalto, um cambaleio ou um empurrão na direção do golpe mostra que a força chega ao corpo (`physical-hit-reactions`).
3. O som. Use um estalo seco com um baque grave por baixo, varie um pouco o tom de golpe para golpe, e abaixe o ruído de fundo por um instante (`sound-variation`, `audio-ducking`).
4. Efeitos que mostram a direção, como faíscas, um rastro atrás da arma, um clarão curto no alvo ou um pequeno coice da câmera (`juice-and-feedback-layers`).

### Jogos online

Em um jogo em rede, o atacante e o alvo podem ser simulados em máquinas diferentes. Se só um dos lados pausa a simulação, os dois se afastam pelo tamanho do congelamento a cada golpe. Há duas saídas. O congelamento pode fazer parte de uma simulação que os dois lados rodam exatamente do mesmo jeito, o que é comum em jogos de luta com rollback. Ou só a parte visual congela, ou seja, a animação e o tremor. A simulação continua andando, e a animação alcança depois.

### Problemas comuns

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O jogo trava depois de um golpe | O temporizador do congelamento conta tempo escalado, que é zero | Conte o congelamento em tempo real, por lutador |
| O tremor da câmera para no meio | O tremor usa tempo escalado | Rode os efeitos em tempo não escalado |
| Apertos de combo somem | O buffer de entrada envelhece durante o congelamento | Deixe o buffer envelhecer no relógio do próprio lutador |
| Ataques com muitos golpes travam o jogo | Os congelamentos são somados | `max(atual, novo)` com um limite máximo |
| O congelamento recomeça em cada quadro de sobreposição | Ele é disparado pela sobreposição, e não por um contato novo | Dispare uma vez por ID de golpe |
| Golpes leves e pesados parecem iguais | Todo congelamento tem o mesmo tamanho | Escale de 50 a 120 ms pelo peso |
| As duas máquinas discordam online | Só uma delas pausou a simulação | O mesmo congelamento nos dois lados, ou congelamento só dos visuais |

### Fontes

- Masahiro Sakurai, [Stop for Big Moments!](https://www.youtube.com/watch?v=OdVkEOzdCPw) e [Eight Hit Stop Techniques](https://www.youtube.com/watch?v=tycbMSjDDLg)
- Martin Jonasson e Petri Purho, "Juice It or Lose It", GDC Europe 2012: https://www.gdcvault.com/play/1016487/Juice-It-or-Lose
- Jakob Nielsen, "Response Time Limits", 1993: https://www.nngroup.com/articles/response-times-3-important-limits/
- Mark Brown, "Secrets of Game Feel and Juice", 2015: https://www.youtube.com/watch?v=216_5nu4aVQ
