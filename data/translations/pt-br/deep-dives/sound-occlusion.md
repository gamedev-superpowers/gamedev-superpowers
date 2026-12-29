## O que uma parede faz com um som

Um guarda dispara um rifle a 4 metros, atrás de uma parede de concreto com 25 cm de espessura. Se o jogo só reduz o volume em 18 dB, o tiro soa como um rifle em campo aberto, a cerca de 30 metros. Um tiro atrás de concreto soa diferente, porque uma parede bloqueia altas frequências muito mais do que baixas:

- Altas frequências (4–16 kHz) têm ondas curtas, de 2–9 cm. O concreto bloqueia quase todas elas.
- Baixas frequências (60–250 Hz) têm ondas longas, de 1,4–5,7 m. Elas atravessam paredes finas e se curvam em volta de quinas. Essa curvatura se chama difração.

Uma versão convincente tem quatro partes:

1. Um filtro que remove as altas frequências, em passos que soem uniformes ao ouvido.
2. Um caminho em volta da parede, por portas e janelas, além do raio que atravessa a parede.
3. Controle separado do som direto e da reverberação.
4. Um limite de quantos sons são misturados, para que 300 sons ativos caibam nos 10,67 ms que a thread de áudio tem para cada bloco.

---

## O filtro passa-baixas

Um filtro passa-baixas deixa passar as frequências baixas e enfraquece as altas. A frequência em que ele começa a fazer isso é o seu ==cutoff==. O tipo mais simples tira 6 dB a mais a cada oitava acima do cutoff, e uma oitava é o dobro da frequência. Em livros sobre filtros ele é escrito `H(s) = 1 / (1 + s / omega_c)`, com `omega_c = 2 * pi * f_c` e `f_c` como o cutoff.

Em um jogo, o filtro trabalha sobre amostras, geralmente `f_s = 48,000` por segundo. `x[n]` é a amostra que entra e `y[n]` a que sai. Há duas formas comuns de calcular `y[n]`:

1. O caminho mais curto move a saída uma parte do caminho até cada nova amostra:
   `alpha = 1 - exp(-2 * pi * f_c / f_s)`
   `y[n] = y[n-1] + alpha * (x[n] - y[n-1])`
2. A outra forma é o filtro TPT (topology-preserving transform, descrito por Zavalishin). Ele guarda a memória em `s`:
   `g = tan(pi * min(f_c, 0.49 * f_s) / f_s)`
   `a = g / (1 + g)`
   `v = (x[n] - s) * a;  y[n] = v + s;  s = y[n] + v;`

O filtro TPT precisa de mais uma soma por amostra. Em troca, o seu cutoff fica exato quase até 24 kHz, a maior frequência que 48.000 amostras por segundo conseguem representar. Ele também se mantém estável quando o cutoff muda depressa, por exemplo enquanto o jogador corre por trás de uma parede. O código abaixo usa esse filtro.

O custo é pequeno. Um som que está tocando se chama voz, e 64 vozes estéreo são cerca de 6 milhões de amostras por segundo. Com cinco somas e multiplicações para cada uma, são cerca de 30 milhões de operações por segundo. Um núcleo de CPU faz vários bilhões.

### Mova o cutoff em oitavas

Seja `occ` a parte do som que está bloqueada, de 0 (ar livre) a 1 (concreto grosso). A ideia óbvia é mover o cutoff de 20.000 Hz até 400 Hz em passos iguais: `f_c = 20000 * (1 - occ) + 400 * occ`. Mas com `occ = 0.5` isso dá 10.200 Hz. É só cerca de uma oitava abaixo de 20.000 Hz, e você mal ouve a diferença. Quase metade de todas as oitavas passa então nos últimos dez por cento, entre 0,90 e 1,00.

As pessoas ouvem a altura em oitavas, então o cutoff também deve se mover em oitavas:

```text
f_c(occ) = f_max * pow(f_min / f_max, occ)
```

| Oclusão `occ` | Passos iguais em Hz | Passos iguais em oitavas | Como soa |
| --- | --- | --- | --- |
| `0.00` | `20,000 Hz` | `20,000 Hz` | O som direto, sem mudança |
| `0.25` | `15,100 Hz` (nenhuma mudança audível) | `7,521 Hz` | As frequências mais altas ficam um pouco mais fracas |
| `0.50` | `10,200 Hz` (quase não abafa) | `2,828 Hz` | Atrás de uma porta de madeira ou de um vidro |
| `0.75` | `5,300 Hz` | `1,064 Hz` | Atrás de uma parede interna grossa, ou em volta de uma quina |
| `1.00` | `400 Hz` | `400 Hz` | Atrás de concreto grosso, com só os graves restando |

```cpp
#include <algorithm>
#include <cmath>

struct OcclusionLPF {
    float state = 0.0f;         // memória do integrador TPT
    float currentCoeff = 0.99f; // suavizado por amostra para eliminar o zipper noise

    static float cutoffFromOcclusion(float occ, float fMin = 400.0f, float fMax = 20000.0f) {
        occ = std::clamp(occ, 0.0f, 1.0f);
        return fMax * std::pow(fMin / fMax, occ);
    }

    // Roda na thread de áudio em tempo real (zero alocações, zero locks).
    void processBlock(float* samples, int numSamples, float targetOcc, float sampleRate) {
        constexpr float kPi = 3.14159265358979f;
        float fc = cutoffFromOcclusion(targetOcc);
        float g = std::tan(kPi * std::min(fc, 0.45f * sampleRate) / sampleRate);
        float targetCoeff = g / (1.0f + g);

        // Rampa linear ao longo do bloco de áudio (ex.: 512 amostras = 10.67 ms) evita cliques.
        float step = (targetCoeff - currentCoeff) / static_cast<float>(numSamples);

        for (int i = 0; i < numSamples; ++i) {
            currentCoeff += step;
            float v = (samples[i] - state) * currentCoeff;
            float y = v + state;
            state = y + v;
            samples[i] = y;
        }
    }
};
```
```plain
Deixa um som abafado quando algo se mete no caminho. Uma parede segura mais os tons altos do que os baixos.

1. A partir de quanto está bloqueado, calcule até qual tom o som passa: 20.000 Hz com caminho livre, 400 Hz quando está bloqueado.
2. Percorra o som amostra por amostra, e enfraqueça tudo acima desse tom.
3. Mude para uma nova configuração aos poucos, ao longo de um bloco inteiro de amostras. Uma mudança brusca faria clique.
```

---

## Pela parede e em volta dela

Um único raio do som até o ouvinte dá uma resposta errada em duas situações:

1. Um poste de luz com 15 cm de espessura cruza o raio por 2 frames. A oclusão salta de 0 para 1 e volta a 0, e o som fica abafado por um instante.
2. Um guarda está em volta de uma quina, a 3 metros de uma porta aberta. O raio atinge uma parede de concreto, então o jogo trata o som como totalmente bloqueado. Na realidade, o som passa pela porta, e essa também é a direção de onde você o ouve.

Por isso, motores de áudio como o Wwise Spatial Audio combinam dois caminhos:

- Pela parede: envie de 1 a 5 raios a pontos levemente diferentes em volta do som, em uma thread de trabalho e nunca na thread de áudio. Cada material no caminho tira um pouco de volume. Você ajusta esses valores pelo ouvido. Um começo é 4 dB para vidro, 12 dB para uma parede interna fina (drywall) e 32 dB para concreto. Deixe o resultado mudar ao longo de 100–200 ms, para que ele nunca salte.
- Em volta da parede: cada porta e janela é um ==portal==, um ponto por onde o som pode passar de um cômodo para o seguinte. Encontre o caminho mais curto do som, através de portais abertos, até o ouvinte, por exemplo com o algoritmo de Dijkstra. Depois compare o comprimento dele, `d_path`, com a linha reta, `d_direct`:

```text
    [Guarda] ──── 3 m ────► (Portal da porta P)
                                   │
                                  4 m
                                   ▼
                               [Jogador]

  d_direct = 5.0 m (bloqueado por parede de concreto sólida)
  d_path   = 3.0 + 4.0 = 7.0 m (ângulo da curva = 90 graus em volta da borda do portal)

  Oclusão por difração = clamp((d_path / d_direct - 1.0) * kStretch + bendAngle / pi, 0, 1)
  Posição aparente da fonte = Portal P (colocado à distância d_path para a atenuação continuar precisa)
```

Quanto mais longo o caminho em volta e mais fechada a curva, mais abafado fica o som. `kStretch` é um número que você ajusta, e o código abaixo usa 0.75. O som é tocado a partir da direção do último portal, como se estivesse a `d_path` de distância, que é 7 m neste exemplo.

```cpp
#include <algorithm>
#include <cmath>
#include <limits>
#include <vector>

struct Vec3 { float x, y, z; };
inline float dist3(Vec3 a, Vec3 b) {
    float dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return std::sqrt(dx * dx + dy * dy + dz * dz);
}

struct PortalNode {
    Vec3  pos;
    float openness; // 0.0 = porta fechada, 1.0 = totalmente aberta
    std::vector<int> neighbors; // Portais conectados nos cômodos compartilhados
};

struct DiffractionResult {
    float pathLength;
    float occlusion;      // [0, 1]
    Vec3  apparentSource; // Último portal antes do ouvinte (guia a panorâmica estéreo/HRTF)
};

// Encontra o caminho de difração mais curto por portais abertos em um grafo pequeno de portais internos (50 a 300 nós).
DiffractionResult computePortalDiffraction(const std::vector<PortalNode>& portals,
                                           Vec3 emitter, int emitterPortalStart,
                                           Vec3 listener, int listenerPortalEnd) {
    const int n = static_cast<int>(portals.size());
    constexpr float INF = std::numeric_limits<float>::infinity();
    std::vector<float> dist(n, INF);
    std::vector<int>   parent(n, -1);
    std::vector<bool>  visited(n, false);

    // Semeia com os portais visíveis no cômodo da fonte (simplificado para uma semente aqui).
    if (portals[emitterPortalStart].openness >= 0.05f)   // uma primeira porta fechada não deixa nada sair
        dist[emitterPortalStart] = dist3(emitter, portals[emitterPortalStart].pos);

    for (int iter = 0; iter < n; ++iter) {
        int u = -1;
        float best = INF;
        for (int i = 0; i < n; ++i) {
            if (!visited[i] && dist[i] < best) { best = dist[i]; u = i; }
        }
        if (u == -1 || u == listenerPortalEnd) break;
        visited[u] = true;

        for (int v : portals[u].neighbors) {
            if (portals[v].openness < 0.05f) continue; // porta fechada bloqueia a difração
            float closedPenalty = (1.0f - portals[v].openness) * 6.0f;
            float alt = dist[u] + dist3(portals[u].pos, portals[v].pos) + closedPenalty;
            if (alt < dist[v]) {
                dist[v] = alt;
                parent[v] = u;
            }
        }
    }

    float dDirect = std::max(dist3(emitter, listener), 0.1f);
    if (!std::isfinite(dist[listenerPortalEnd])) {
        return { INF, 1.0f, emitter }; // Isolado: volta só à transmissão pela parede
    }

    float dPath = dist[listenerPortalEnd] + dist3(portals[listenerPortalEnd].pos, listener);
    float ratio = std::max(0.0f, (dPath / dDirect) - 1.0f);
    float occ = std::min(1.0f, ratio * 0.75f);           // kStretch = 0.75; acrescente bendAngle / pi se você souber o ângulo
    return { dPath, occ, portals[listenerPortalEnd].pos };
}
```
```plain
Descobre por onde o som passa pelas portas até o seu ouvido.

1. Os cômodos são um mapa de portas, e cada porta sabe para quais outras ela leva.
2. Comece na porta mais próxima do som. Sempre siga a partir da porta com o caminho mais curto até ali. Uma porta fechada não deixa nada passar, e uma meio aberta conta como um caminho mais longo.
3. Compare esse caminho com a linha reta através das paredes. Quanto maior o desvio, mais abafado o som.
4. Deixe o som vir da última porta antes de você, porque é ali que você o ouviria.
5. Se não há caminho nenhum, só sobra o som que atravessa as paredes.
```

Compare quanto som se perde em cada caminho, e use o caminho que perde menos, porque é o que você ouve melhor. Atrás de uma parede interna fina, pode ser o caminho pela parede. Atrás de concreto, quase sempre é a porta aberta.

---

## Som direto e reverberação compartilhada

Não dê a cada voz a sua própria reverberação. Com 64 vozes e uma reverberação de 2 segundos cada, a CPU calcularia o mesmo cômodo 64 vezes. Em vez disso, o mixer divide cada voz em duas partes. A parte seca é o som direto. A parte molhada vai para uma reverberação que muitas vozes compartilham:

```text
Voz i (PCM decodificado)
  ├──► [LPF de oclusão direta + ganho] ──► [HRTF / panorâmica estéreo] ──► Barramento seco ──┐
  │                                                                                          ├──► Saída master
  └──► [Ganho de envio de obstrução] ──► Barramento aux do cômodo compartilhado (1 de 2–4 reverbs FDN) ┘
```

Neste diagrama, PCM são amostras puras e LPF é o filtro passa-baixas. Um HRTF é um filtro que dá a um som a sua direção nos fones de ouvido. Um barramento soma os sons que entram nele, e FDN é um tipo comum de reverberação.

Um pilar e uma porta fechada mudam essas duas partes de maneiras diferentes:

- Obstrução: o som e o ouvinte estão no mesmo cômodo, com um pilar de concreto entre eles. A parte seca fica mais baixa e perde altas frequências, por exemplo com `occ = 0.7`. A parte molhada fica perto de 100%, porque o som ainda chega até você pelo teto e pelas paredes.
- Oclusão: o som está em outro cômodo, atrás de uma porta fechada. As duas partes ficam abafadas. A reverberação do outro cômodo chega até você pela porta, então não envolve você como a reverberação do seu próprio cômodo envolve.

---

## Quantas vozes misturar

Numa luta grande, 250–400 sons podem estar ativos ao mesmo tempo: impactos de bala, cápsulas de cartucho, fogo, pássaros, explosões distantes e falas.

A thread de áudio mistura os sons em blocos. A 48 kHz, um bloco de 512 amostras dura 10,67 ms, e um bloco de 256 amostras dura 5,33 ms. O próximo bloco precisa estar pronto antes de o atual terminar. Decodificar 300 sons comprimidos e posicionar cada um no espaço pode levar mais do que isso, e então o jogador ouve cliques e chiados.

Então o jogo mistura um número fixo de vozes, geralmente 32–64. Elas são chamadas de vozes físicas. Todos os outros sons viram ==vozes virtuais==: o jogo acompanha essas, mas não as mistura.

- Cada som recebe uma nota de quão bem pode ser ouvido, de 50 a 100 vezes por segundo:
  `scoreDb = baseVolumeDb + priorityBiasDb - distanceAttenuationDb - occlusionLossDb`
- Os 64 sons com as maiores notas são vozes físicas. Eles são decodificados, filtrados e misturados.
- Os outros são virtuais. Cada um precisa de cerca de 40 bytes, e nenhuma decodificação ou filtragem. Para cada bloco, o jogo só avança a posição dele: `playheadSample += blockSamples`. Quando o jogador volta a um gerador que virou virtual, o som dele continua no ponto do loop em que estaria agora.
- Uma voz que já é física ganha 3 dB extras. Sem isso, dois sons igualmente altos poderiam trocar de lugar 100 vezes por segundo.

```cpp
#include <algorithm>
#include <cstdint>
#include <vector>

struct SoundVoice {
    uint32_t id;
    float    scoreDb;        // baseGain + priorityBias - distAtten - occLoss
    uint64_t playheadSample;
    uint64_t totalSamples;
    bool     looping;
    bool     isPhysical;     // True = slot real de DSP/decodificação; False = rastreador virtual de tempo
    float    fadeGain;       // Ganho atual; o mixer o move para fadeTarget ao longo de 10 ms
    float    fadeTarget;     // 1 = fade in, 0 = fade out, e depois o mixer libera o slot
};

void updateVoiceVirtualization(std::vector<SoundVoice>& voices, size_t maxPhysicalVoices,
                               uint32_t blockSamples) {
    constexpr float kHysteresisDb = 3.0f; // Favorece as vozes físicas atuais, contra a troca constante

    // 1. Ordena em ordem decrescente pela nota efetiva (vozes físicas ganham 3 dB de aderência).
    std::vector<size_t> order(voices.size());
    for (size_t i = 0; i < voices.size(); ++i) order[i] = i;

    std::sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        float sa = voices[a].scoreDb + (voices[a].isPhysical ? kHysteresisDb : 0.0f);
        float sb = voices[b].scoreDb + (voices[b].isPhysical ? kHysteresisDb : 0.0f);
        return sa > sb;
    });

    // 2. Promove as N primeiras a físicas; rebaixa as demais a rastreamento virtual sem DSP.
    for (size_t rank = 0; rank < order.size(); ++rank) {
        SoundVoice& v = voices[order[rank]];
        bool shouldBePhysical = (rank < maxPhysicalVoices) && (v.scoreDb > -72.0f);

        if (shouldBePhysical && !v.isPhysical) {
            v.isPhysical = true;
            v.fadeGain = 0.0f;
            v.fadeTarget = 1.0f; // Sobe ao longo dos próximos 10 ms
        } else if (!shouldBePhysical && v.isPhysical) {
            v.isPhysical = false;
            v.fadeTarget = 0.0f; // Primeiro desvanece, depois libera o decodificador e o slot de DSP
        }

        // Uma voz virtual custa uma soma inteira por bloco e mantém a posição exata enquanto está em silêncio.
        if (!v.isPhysical) {
            v.playheadSample += blockSamples;
            if (v.looping && v.totalSamples > 0) {
                v.playheadSample %= v.totalSamples;
            }
        }
    }
}
```
```plain
Toca só os sons mais importantes quando há muitos, sem que os outros percam o lugar.

1. Ordene os sons por quão altos e importantes eles são. Um que já está tocando ganha 3 decibéis extras, para que dois sons parecidos não fiquem trocando o tempo todo.
2. Toque os primeiros da lista, até o limite permitir. Sons baixos demais para ouvir ficam de fora.
3. Um som que sai desvanece, e um novo entra desvanecendo, para que nada faça clique.
4. Um som que não está tocando só conta onde ele estaria agora. Quando volta, continua do lugar certo.
```

---

## Erros comuns

- Raios na thread de áudio. A thread precisa esperar até o sistema de física ficar livre, perde os seus 10,67 ms, e o som chia. Envie os raios e procure os portais em uma thread de trabalho, de 10 a 30 vezes por segundo. Entregue os resultados à thread de áudio sem lock, por exemplo em variáveis atômicas.
- Um cutoff que muda só entre blocos. Um salto de 18 kHz para 500 Hz faz um estalo. Muitos pequenos saltos seguidos soam como um zíper, por isso isso se chama zipper noise. Mude o valor um pouco a cada amostra, como faz o `processBlock` no código do filtro.
- Uma voz que para no meio. Quando outro som toma o lugar dela, o sinal cai a zero de uma amostra para a seguinte, e você ouve um clique. Desvaneça a voz antiga primeiro, ao longo de 5–10 ms (256–512 amostras).
- Sons curtos como vozes virtuais. Um passo distante de 0,3 s acaba antes que alguém pudesse ouvi-lo de novo. Pare esses sons quando perderem o lugar, e mantenha as vozes virtuais para loops, falas e música.
