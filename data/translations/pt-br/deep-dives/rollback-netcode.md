## Um frame pode decidir uma rodada

Um jogo de luta roda a 60 frames por segundo, então um frame dura 16,7 ms. Muitos golpes só podem ser punidos em 2 a 4 frames. Agora coloque os dois jogadores a 80 ms de distância pela internet. A entrada do adversário para um frame chega até você cerca de 5 frames depois.

Há duas formas de lidar com isso:

1. Esperar. Simule um frame só quando souber a entrada do adversário para ele. Isso é ==delay-based netcode==.
2. Chutar. Simule agora, e conserte o passado quando o chute se mostrar errado. Isso é ==rollback netcode==.

Esperar atrasa as entradas dos dois jogadores pelo mesmo número de frames, para que as duas máquinas simulem a mesma coisa. Com 5 frames de atraso, cada soco sai 83 ms depois do aperto. O atraso também muda com o ping, então o tempo que o jogador sabe de cor deixa de funcionar. O rollback mostra a sua própria entrada na hora e esconde o atraso do adversário.

---

## Por que chutar funciona

Os jogadores não mudam a entrada em todo frame. Eles seguram para frente por 20 frames, agacham por 30, ou apertam um botão uma vez. Então o chute mais simples acerta na maioria dos frames: o adversário continua fazendo o que a última entrada conhecida dizia. Quando erra, o jogo precisa refazer os frames em que não conhecia a entrada real.

```text
frame:        100 101 102 103 104 105 106
real remote:   →   →   →   ↓   ↓   ↓   ↓      (agachar começa em 103)
predicted:     →   →   →   →   →   →          (última conhecida era →)
arrives at:   105 106 107 108 109 110 111     (5 frames depois)

No frame 108 chega a entrada do 103: ↓ ≠ →
  -> carregue o estado salvo do frame 103
  -> simule de novo 103..107 com ↓ (real) para 103 e ↓ (novo palpite) depois
  -> continue em 108 como se nada tivesse acontecido
```

Os frames simulados de novo nunca são mostrados. Só o presente corrigido é desenhado. Se o agachar mudou pouco em 5 frames, o jogador vê uma correção pequena. Se o palpite escondeu um golpe inteiro, o adversário aparece no meio dele. Por isso jogos com rollback ainda adicionam de 1 a 3 frames de ==atraso de entrada==, o que deixa os rollbacks mais curtos.

---

## O que a simulação precisa oferecer

O rollback só funciona quando a simulação do jogo atende a estas condições:

| A simulação precisa ser | Por quê | O que exige |
| --- | --- | --- |
| Determinística | As mesmas entradas precisam dar o mesmo resultado nas duas máquinas, ou elas se afastam depois de um rollback | Passo de tempo fixo, inteiros ou ponto fixo, números aleatórios de uma semente conhecida, listas sempre lidas na mesma ordem |
| Barata de salvar e carregar | Um snapshot é tirado em todo frame e carregado em todo rollback | Arrays e structs simples. A NetherRealm gastou de um a dois anos-pessoa salvando e restaurando estado, e apoiou-se em cópias de memória e buffers trocados em vez de consertar ponteiros |
| Barata de simular um passo | Cada frame desenhado pode precisar de até *N* passos extras | Com uma janela de 8 frames, um passo custa cerca de 1/9 do frame |
| Separada do som e da imagem | Sons e partículas não podem começar de novo quando um frame é simulado outra vez | Efeitos começam de frames confirmados, ou cada um tem um ID e toca só uma vez |

A NetherRealm apresentou uma palestra sobre isso na GDC 2018. O título dela cita o orçamento de Mortal Kombat e Injustice 2: 8 frames em 16 ms.

---

## Um laço de rollback completo

Este é um núcleo de rollback completo em Python para um jogo de dois jogadores. A simulação é um jogo de luta minúsculo que usa só inteiros, o mesmo que a demo roda. As entradas são máscaras de bits: 1 é esquerda, 2 é direita, 4 é ataque.

```python
from dataclasses import dataclass, field

def step(s, a, b):
    """Simulação inteira e determinística: s = [x1, cd1, hp1, x2, cd2, hp2, hit1, hit2]."""
    s = s[:]
    for p, inp in ((0, a), (1, b)):
        o = p * 3
        move = (1 if inp & 2 else 0) - (1 if inp & 1 else 0)
        if s[o + 1] < 18:
            s[o] = max(40, min(600, s[o] + move * 3))
        if s[o + 1] > 0:
            s[o + 1] -= 1
        elif inp & 4:
            s[o + 1] = 30
        if s[o + 1] == 0:
            s[6 + p] = 0
    if s[3] - s[0] < 36:                      # mantém os lutadores separados
        m = (s[0] + s[3]) // 2
        s[0], s[3] = m - 18, m + 18
    for p in (0, 1):
        o, e = p * 3, (1 - p) * 3
        active = 20 <= s[o + 1] <= 24
        if active and not s[6 + p] and s[3] - s[0] < 76:
            s[6 + p] = 1
            s[e + 2] = s[e + 2] - 1 if s[e + 2] > 1 else 10
            s[e] += -14 if p else 14
    return s

@dataclass
class Rollback:
    delay: int                                 # atraso local da entrada, em frames
    window: int = 8                            # máximo de frames que podemos voltar
    frame: int = 0
    state: list = field(default_factory=lambda: [220, 0, 10, 420, 0, 10, 0, 0])
    saved: dict = field(default_factory=dict)  # frame -> estado no início do frame
    local: dict = field(default_factory=dict)  # frame -> entrada local (já atrasada)
    used: dict = field(default_factory=dict)   # frame -> entrada remota com que simulamos
    remote: dict = field(default_factory=dict) # frame -> entrada remota confirmada
    last_confirmed: int = -1
    rollbacks: int = 0

    def guess(self, f):
        if f in self.remote:
            return self.remote[f]
        return self.remote.get(self.last_confirmed, 0)   # repete a última entrada conhecida

    def receive(self, f, inp):
        """Chamado quando a entrada do adversário para o frame f chega."""
        self.remote[f] = inp
        while self.last_confirmed + 1 in self.remote:
            self.last_confirmed += 1

    def can_advance(self):
        return self.frame - self.last_confirmed <= self.window   # senão, espera um frame

    def advance(self, pressed_now):
        self.local[self.frame + self.delay] = pressed_now
        # 1. encontra o frame mais antigo cujo palpite errou
        wrong = [f for f, r in self.remote.items()
                 if f < self.frame and f in self.used and self.used[f] != r]
        if wrong:
            start = min(wrong)
            s = self.saved[start]
            for f in range(start, self.frame):            # 2. simula de novo até agora
                self.saved[f] = s
                self.used[f] = self.guess(f)
                s = step(s, self.local.get(f, 0), self.used[f])
            self.state = s
            self.rollbacks += 1
        # 3. simula o frame novo
        self.saved[self.frame] = self.state
        self.used[self.frame] = self.guess(self.frame)
        self.state = step(self.state, self.local.get(self.frame, 0), self.used[self.frame])
        self.frame += 1
        # 4. esquece o que nunca mais poderá ser revertido
        for f in [f for f in self.saved if f < self.frame - self.window - 2]:
            del self.saved[f]
```
```plain
Um pequeno jogo de luta para dois jogadores que não espera pela rede.

1. As regras usam só inteiros, então os dois computadores chegam ao mesmo resultado.
2. Seu próprio botão conta com alguns frames de atraso. Isso dá tempo para ele chegar ao outro lado.
3. Se o botão do outro jogador ainda não chegou, chute que ele continua fazendo o mesmo de antes, e siga em frente. Guarde uma cópia de cada frame.
4. Se o botão real chegar e o palpite tiver errado, volte para aquele frame e jogue tudo até agora de novo. Os jogadores veem só o resultado.
5. Se o outro lado estiver mais de 8 frames atrasado, espere. As cópias antigas demais para voltar são apagadas.
```

O teste abaixo joga contra um adversário simulado com latência. Em cada frame confirmado, ele compara o estado com uma simulação que conhecia todas as entradas desde o início.

```python
import random

def opponent(f):                       # mantém cada entrada por ~14 frames
    random.seed(f // 14)
    return random.choice([0, 1, 2, 4, 5, 6])

def me(f):
    random.seed(10_000 + f // 20)
    return random.choice([0, 1, 2, 4, 5, 6])

LATENCY, DELAY = 5, 2                  # em frames
rb = Rollback(delay=DELAY)
truth = [220, 0, 10, 420, 0, 10, 0, 0]
truth_at = {}
for F in range(3000):
    arrived = F - LATENCY + DELAY      # o remoto também atrasa a própria entrada em DELAY
    if arrived >= 0:
        rb.receive(arrived, opponent(arrived))
    truth_at[F] = truth
    rb.advance(me(F))
    truth = step(truth, rb.local.get(F, 0), opponent(F))
    c = rb.last_confirmed
    if c >= 0 and c + 1 in rb.saved and c + 1 in truth_at:
        assert rb.saved[c + 1] == truth_at[c + 1], F
print("rollbacks:", rb.rollbacks, "state matched at every confirmed frame")
```
```plain
Um teste com 3.000 frames, no qual cada botão do outro jogador leva 5 frames para chegar. Uma segunda cópia do jogo recebe todos os botões de uma vez, então conhece a verdade. Todo frame que não pode mais mudar precisa coincidir com essa cópia.
```

Com 5 frames de latência e 2 de atraso de entrada, só 3 frames são chutados. Assim, nenhum rollback volta mais de 3 frames.

---

## Escolhendo o atraso de entrada

Cada frame de atraso de entrada é um frame a menos para chutar. Esta é a troca para uma latência de 5 frames em um sentido, cerca de 83 ms:

| Atraso de entrada | Frames chutados | Sua própria entrada | Maior correção que você pode ver |
| --- | --- | --- | --- |
| 0 | 5 | na hora | o adversário pula 5 frames de movimento |
| 2 | 3 | após 33 ms, raramente percebido | 3 frames |
| 5 | 0 | após 83 ms, pesado | nenhuma (é o netcode por atraso) |

A maioria dos jogos com rollback escolhe de 1 a 3 frames e mostra a opção ao jogador. Alguns a mudam conforme o ping medido. Isso mantém os rollbacks curtos, mas o atraso deixa de ser sempre o mesmo, e jogadores competitivos normalmente preferem um valor fixo.

---

## Erros comuns

- As máquinas dessincronizam depois de um rollback. Um frame simulado de novo deu outro resultado da primeira vez, porque algo fora do estado salvo mudou. Pode ser uma variável estática, um resultado de física guardado, um gerador aleatório que não foi salvo, ou um hash map lido em outra ordem. Troque um checksum de cada frame confirmado e registre o primeiro que difere.
- Efeitos tocam duas vezes. Uma faísca de acerto começou no frame 103, depois o rollback simulou o frame 103 de novo e começou outra. Dispare efeitos a partir de frames confirmados, ou dê a cada um um ID (frame e origem) e pule os IDs que já tocaram.
- Os rollbacks ficam longos demais. Numa conexão ruim, o jogo precisa refazer mais frames do que o processador consegue simular a tempo, e a imagem engasga. Limite a janela, e congele um frame quando ela estiver cheia.
- Uma máquina fica na frente. Ela então sempre precisa chutar mais frames que a outra. Compare quanto cada lado está à frente, e desacelere o mais rápido de vez em quando, em um frame, como faz o GGPO.
- Números de ponto flutuante arredondam de forma diferente. Mesmo com passo de tempo fixo, outro compilador ou processador pode dar outro último dígito. Jogos de luta costumam usar inteiros ou ponto fixo em tudo o que afeta a partida.

---

## Quando usar, e quando não usar

Use em jogos de luta, platform fighters, e em esportes e corridas com poucos jogadores. Também serve a outros jogos em que duas máquinas se conectam diretamente, as entradas são pequenas e o estado é compacto.

Dispense quando há muitos jogadores, um mundo de física grande ou milhares de unidades. Salvar tudo isso e simulá-lo de novo em cada frame é caro demais. Use predição com um servidor que dá a palavra final, ou lockstep determinístico com atraso de entrada.

---

## Fontes

- Tony Cannon, *GGPO: Good Game, Peace Out Rollback Network SDK* (código aberto): https://github.com/pond3r/ggpo
- Michael Stallone, *8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2*, GDC 2018: https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback
- Edgegap, um resumo escrito dessa palestra, com os números: https://edgegap.com/blog/game-backend-deep-dive-mortal-kombat-x-injustice-2-rollback
- Infil, *Netcode [p1]: Fightin' Words*, 2020: https://words.infil.net/w02-netcode.html
- Glenn Fiedler, *Deterministic Lockstep*: https://gafferongames.com/post/deterministic_lockstep/
- Glenn Fiedler, *Floating Point Determinism*: https://gafferongames.com/post/floating_point_determinism/
