## O som chega depois da batida

O jogador aperta um botão, e a bateria deveria soar no mesmo instante. Entre o aperto e o alto-falante ficam o sistema de entrada, o frame do jogo, o mixer de áudio, uma fila de ==audio buffers== e o próprio hardware do dispositivo. O guia do Android pede que os dispositivos mantenham 20 ms ou menos para entrada e saída juntas, e diz que músicos em geral precisam de 10 ms.

A maior parte que um jogo controla é a fila de buffers. Uma fila curta significa menos atraso, mas também um risco maior de o som estalar. O resto do atraso não pode ser removido, então um jogo de ritmo precisa planejá-lo.

---

## De onde vêm os milissegundos

Um dispositivo de áudio não pega as amostras uma por uma. Em intervalos regulares, ele chama uma função do programa, o callback de áudio, e pede um bloco de frames. Um frame é uma amostra para cada canal. O tempo que um buffer cobre é:

```text
tempo do buffer = frames por buffer / taxa de amostragem

  64 / 48000 = 1,33 ms
 128 / 48000 = 2,67 ms
 256 / 48000 = 5,33 ms
 512 / 48000 = 10,67 ms
1024 / 44100 = 23,2 ms
```

A saída costuma ter mais de um buffer: o que o hardware está tocando, o próximo e, muitas vezes, mais um de margem. Com três buffers de 256 frames, a fila sozinha soma 3 × 5,33 ≈ 16 ms. O jogo acrescenta o seu próprio atraso, porque o som começa no frame do jogo depois que a entrada é lida: até 16,7 ms a 60 fps. Depois, o som passa pelo mixer do sistema operacional, pelos conversores e às vezes pelo Bluetooth. O total facilmente fica entre 40 e 60 ms, mesmo numa boa máquina.

| Parte | Tamanho típico | Quem controla |
| --- | --- | --- |
| Entrada até a lógica do jogo | 0–16,7 ms (um frame) | jogo |
| Lógica do jogo até a thread de áudio | 0–1 buffer | jogo e engine |
| Fila de buffers de saída | 2–4 buffers | engine, API, dispositivo |
| Caminho do dispositivo e do sistema | 2–30 ms; Bluetooth costuma ficar entre 100 e 200 ms | dispositivo |

Fones Bluetooth são o caso mais lento. O som é comprimido, enviado e bufferizado de novo, e isso leva mais tempo do que todas as outras partes juntas. Nenhuma configuração de buffer no jogo muda isso, por isso jogos de ritmo oferecem uma tela de calibração.

---

## Buffers menores, mais underruns

Com um buffer menor, a thread de áudio tem menos tempo para encher o seguinte. Se o callback atrasar nem que seja uma vez, o dispositivo fica sem o que tocar. Ele toca silêncio ou repete o bloco antigo, e o jogador ouve um clique ou um chiado. Isso é um ==underrun==, também chamado de xrun ou glitch.

O callback se atrasa quando o seu trabalho demora demais, ou quando a sua thread precisa esperar por algo. Código que evita as duas coisas é chamado de real-time safe. Ele segue quatro regras:

- Nunca aloque nem libere memória no callback. O alocador pode pegar um lock.
- Nunca pegue um lock (um mutex) que outra thread possa segurar. O escalonador pode ter pausado essa thread.
- Nunca leia arquivos, use a rede, escreva logs nem faça qualquer outra coisa que possa bloquear.
- Mantenha o trabalho por callback mais ou menos constante. Não reconstrua o reverb a cada 10 segundos, por exemplo.

A thread do jogo e a thread de áudio conversam por uma ==fila lock-free==. O jogo adiciona comandos como "toque o som 12 com volume 0,8 na amostra 48.000.123", e o callback os retira no início de cada buffer. Um ring buffer com um único produtor (o jogo) e um único consumidor (o callback) basta:

```cpp
#include <atomic>
#include <cstddef>

template <typename T, size_t N>          // N precisa ser uma potência de dois
class SpscQueue {
    T items[N];
    std::atomic<size_t> head{0};         // escrito pelo consumidor (thread de áudio)
    std::atomic<size_t> tail{0};         // escrito pelo produtor (thread do jogo)
public:
    bool push(const T& v) {              // thread do jogo
        size_t t = tail.load(std::memory_order_relaxed);
        if (t - head.load(std::memory_order_acquire) == N) return false;  // cheia
        items[t & (N - 1)] = v;
        tail.store(t + 1, std::memory_order_release);
        return true;
    }
    bool pop(T& out) {                   // thread de áudio
        size_t h = head.load(std::memory_order_relaxed);
        if (h == tail.load(std::memory_order_acquire)) return false;      // vazia
        out = items[h & (N - 1)];
        head.store(h + 1, std::memory_order_release);
        return true;
    }
};
```
```plain
Uma caixa de correio entre o jogo e a thread de áudio. A thread de áudio nunca pode esperar, porque um buffer atrasado é um clique que todo mundo ouve. Por isso não há lock.

1. A caixa é um anel com um número fixo de lugares. O jogo mexe só na ponta de escrita, e a thread de áudio só na ponta de leitura, então as duas nunca mexem na mesma coisa.
2. Para enviar, o jogo verifica se há espaço, deixa a mensagem e só então avança a sua ponta. O outro lado não consegue ver uma mensagem pela metade.
3. Para receber, a thread de áudio verifica se há uma mensagem, copia-a e avança a sua ponta.
4. Se o anel estiver cheio ou vazio, a resposta é "não" na hora, e ninguém espera.
```

Quando a fila está cheia, o jogo descarta o comando ou tenta de novo no frame seguinte. Ele nunca espera. Vozes e dados de amostra são alocados antecipadamente, então o callback só precisa misturar.

---

## Um modelo do compromisso

Este modelo em Python mostra o que acontece numa máquina ocupada quando você só diminui os buffers. Cada callback precisa de algum tempo para o seu trabalho, e de vez em quando o escalonador atrasa a thread. Um underrun acontece quando o som na fila acaba antes que o callback atrasado termine.

```python
import random

def run(frames, buffers, rate=48000, seconds=60, work_ms=1.0, jitter_ms=3.0, spike_every=200, spike_ms=8.0):
    random.seed(1)
    period = frames / rate * 1000.0          # ms de áudio por buffer
    latency = period * buffers               # latência da fila de saída
    ahead = latency                          # ms de áudio na fila à frente do hardware
    underruns = 0
    for i in range(int(seconds * 1000 / period)):
        cost = work_ms + random.random() * jitter_ms
        if i % spike_every == 0:
            cost += spike_ms                 # um page fault, um GC, um núcleo ocupado
        ahead -= cost                        # o hardware continua tocando enquanto trabalhamos
        if ahead < 0:
            underruns += 1
            ahead = 0
        ahead = min(latency, ahead + period) # nosso novo buffer entra na fila
    return latency, underruns

for frames, buffers in [(64, 2), (128, 2), (256, 2), (256, 3), (512, 2)]:
    lat, bad = run(frames, buffers)
    print(f"{frames:4d} frames x {buffers}: {lat:5.1f} ms, {bad:4d} underruns per minute")
```
```plain
Testa com que frequência o som se quebraria com buffers de tamanhos diferentes. Toca um minuto de som, com um computador que às vezes se atrasa.

1. Calcule quanto som cabe em um buffer, e quanto cabe em todos eles juntos. Essa soma é o atraso que o jogador ouve.
2. Para cada buffer, o trabalho leva um tempo aleatório entre 1 e 4 ms. A cada 200 buffers, um soluço acrescenta 8 ms.
3. Enquanto o computador trabalha, as caixas de som continuam tocando da fila. Se a fila ficar vazia, conte uma falha.
4. Faça isso para cinco tamanhos e imprima o atraso ao lado do número de falhas.
```

```text
  64 frames x 2:   2.7 ms, 39628 underruns per minute
 128 frames x 2:   5.3 ms, 2053 underruns per minute
 256 frames x 2:  10.7 ms,   26 underruns per minute
 256 frames x 3:  16.0 ms,    0 underruns per minute
 512 frames x 2:  21.3 ms,    0 underruns per minute
```

Os custos deste modelo são inventados, então uma máquina real dá outros números. O padrão continua o mesmo: abaixo de certo tamanho, o número de underruns sobe com força, e um terceiro buffer muitas vezes acrescenta menos atraso do que buffers maiores. Aqui, três buffers de 256 frames levam 16,0 ms, e dois buffers de 512 frames levam 21,3 ms, ambos sem nenhum underrun.

Meça o maior tempo que o callback real leva, porque a média esconde os atrasados. Depois escolha a menor fila que ainda tenha margem nesse caso.

---

## Notas por plataforma

- Android: o dispositivo informa a sua taxa de amostragem nativa e o seu burst size, que é o número de frames que ele pega de uma vez (muitas vezes 96–512). Um stream na taxa nativa não precisa de reamostragem. Com um tamanho de buffer que seja múltiplo exato do burst, os callbacks chegam em intervalos regulares. A biblioteca Oboe, do Google, abre um stream AAudio de baixa latência onde o dispositivo tem um, e o jogo pode ajustar o buffer em tempo de execução observando o número de underruns.
- iOS: `AVAudioSession.setPreferredIOBufferDuration` pede um tamanho de buffer, por exemplo 0,005 s. O sistema pode dar outro valor, então leia `ioBufferDuration` depois.
- Web: um `AudioContext` criado com `latencyHint: "interactive"` pede o menor buffer seguro. `baseLatency` informa o atraso de processamento do próprio contexto, e `outputLatency` estima o atraso até as caixas de som. Nem todo navegador suporta as duas.
- Desktop: o modo exclusivo do WASAPI, o ASIO e o CoreAudio chegam a alguns milissegundos. Um jogo costuma rodar em modo compartilhado, ao lado de outros apps, então o buffer do mixer do sistema é somado.

---

## Agendando pelo relógio do áudio

Sempre resta algum atraso. Um jogo de ritmo o mantém constante e o subtrai, e duas regras fazem a maior parte do trabalho:

1. Agende os sons pelo relógio do áudio, e não pelo relógio do jogo. O relógio do áudio é a posição do dispositivo em amostras, e é o único relógio que o jogador ouve. Com `source.start(when)` no Web Audio, ou o deslocamento em amostras na maioria das APIs de engine, um som começa numa amostra exata no futuro. Ele toca na batida mesmo que o frame do jogo tenha atrasado.
2. Julgue cada aperto também pelo relógio do áudio, e tire o atraso medido. O jogador ouve a nota mais tarde do que o jogo a agendou, então o jogo soma o atraso da saída e o da entrada ao tempo da nota. Depois compara o aperto com esse tempo.

```js
const ctx = new AudioContext({ latencyHint: "interactive" });
const beat = 60 / 120;                       // 120 BPM
let next = ctx.currentTime + 0.1;
function schedule() {                         // chame de um timer a cada ~25 ms
  while (next < ctx.currentTime + 0.1) {      // mantém 100 ms agendados à frente
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.start(next);
    osc.stop(next + 0.03);
    next += beat;
  }
}
const offset = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
function judge(pressTime, noteTime, calibration) {
  return pressTime - (noteTime + offset() + calibration);  // segundos antes (<0) ou depois (>0)
}
```
```plain
Um metrônomo no navegador, e um juiz justo para um jogo de ritmo.

1. Os timers de um navegador não são exatos, então o timer não toca os cliques. A cada 25 ms, mais ou menos, ele entrega os cliques da próxima décima de segundo, cada um com o seu tempo exato. O sistema de áudio toca-os pelo próprio relógio.
2. O jogador ouve um clique mais tarde do que o programa o iniciou, porque o som precisa de tempo para sair do dispositivo. O navegador pode dizer quanto.
3. Para julgar um aperto de tecla, compare-o com o momento em que o jogador ouviu a nota: o tempo dela, mais esse atraso, mais a correção que o jogador definiu.
```

A tela de calibração toca cliques e pede que o jogador bata junto. O erro médio é o atraso que os números informados deixaram de fora. Isso também funciona com Bluetooth.

---

## O que dá errado

- O som estala só nas builds de release, ou só num celular. O callback está perto do seu prazo, e um app em segundo plano ou um clock de CPU mais baixo o empurra para além dele. Registre o número de underruns e o maior tempo de callback em dispositivos reais.
- Os sons chegam um pouco cedo ou um pouco tarde. Eles começam com o próximo buffer, e não numa amostra exata, então o tempo deles varia em até um buffer. Agende-os com um deslocamento em amostras.
- O som está bom por minutos e depois estala uma vez. Algo no callback escreve um log, aloca memória ou espera. Remova tudo que possa bloquear, e confira de novo com uma ferramenta como o Perfetto ou o Instruments.
- Todos os dispositivos recebem o mesmo tamanho de buffer. Hardwares diferentes precisam de tamanhos diferentes. Comece pequeno, e aumente o buffer enquanto houver underruns, como fazem os exemplos do Oboe.

---

## Quando usar, e quando não usar

- Use buffers pequenos e o relógio do áudio em jogos de ritmo, jogos musicais e instrumentos. Jogos de luta e de ação precisam deles onde um golpe deve soar no contato, e a VR precisa deles porque o som tem de acompanhar o movimento da cabeça.
- Mantenha buffers maiores em jogos com som de fundo, em cutscenes e em hardware fraco, onde um chiado é pior do que 20 ms de atraso. Jogadores perdoam uma explosão atrasada mais facilmente do que um chiado.

---

## Fontes

- Android Open Source Project, *Contributors to audio latency*: https://source.android.com/docs/core/audio/latency/contrib
- Android Developers, *Audio latency*: https://developer.android.com/ndk/guides/audio/audio-latency
- Google, *Oboe*: https://github.com/google/oboe
- Apple, *preferredIOBufferDuration*: https://developer.apple.com/documentation/avfaudio/avaudiosession/preferredioBufferDuration
- MDN, *AudioContext.outputLatency*: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency
- Ross Bencina, *Real-time audio programming 101: time waits for nothing*: http://www.rossbencina.com/code/real-time-audio-programming-101-time-waits-for-nothing
