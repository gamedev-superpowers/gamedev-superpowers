## Dois erros que puxam em direções opostas

Um controle informa uma posição, e a velocidade é a diferença entre duas posições dividida pelo tempo entre elas. A 90 Hz, esse tempo é de 11,1 ms. Se cada posição estiver errada em 2 mm, a velocidade fica errada em cerca de 2 x 1,41 / 0,0111 = 255 mm/s, um quarto de metro por segundo. Quanto menor o tempo entre as amostras, pior fica.

O remédio é usar mais amostras, e isso traz o segundo erro. A mão que arremessa não se move numa velocidade constante. Ela começa parada, acelera num arco e desacelera de novo, tudo em poucas décimas de segundo. Cada amostra extra vem de uma parte mais antiga e mais lenta do movimento, e aponta para uma direção antiga.

Então uma janela curta é barulhenta e uma janela longa é errada. A média permite escolher quanto de cada uma você aceita. Ela não consegue eliminar as duas.

## O dedo atrasa

Há um terceiro erro, e muitas vezes é o maior. Uma bola de verdade se solta dos dedos. Uma bola virtual espera que o gatilho passe de um limite. Se isso acontece 30 ms depois do momento mais rápido, a mão no nosso modelo já girou cerca de 20 graus. O último frame então tem a velocidade certa e a direção errada, e a moeda voa baixo demais.

Jogadores percebem pequenos erros de tempo. Num estudo do Trinity College Dublin, as pessoas assistiram a arremessos animados cujo momento de soltar foi deslocado em até 50 ms. Um deslocamento de 10 ms passou despercebido. A partir de 20 ms, as pessoas relataram uma jogada alterada com mais frequência do que na original.

Charlie Deck, que fez um jogo de VR sobre arremessar, ataca o atraso na origem. O disparo da soltura acontece quando o gatilho já se soltou uma quantidade fixa a partir do seu valor mais alto desde a pega, e não quando está totalmente aberto. Faça isso primeiro. Cada milissegundo economizado aqui é um que o estimador não precisa adivinhar.

## O que as ferramentas prontas fazem

| Ferramenta | Amostras que lê | O que devolve |
| --- | --- | --- |
| Godot XR Tools | As últimas 5 | Distância total dividida pelo tempo total |
| Unity XR Interaction Toolkit | Até 0,25 s, no máximo 20 frames | Uma média ponderada, vezes 1,5 |
| Plugin do SteamVR, estimativa curta | As últimas 5 | A média simples |
| Plugin do SteamVR, estimativa avançada | O mais rápido dos últimos 10 | A média de dois frames que terminam ali |

Estes são os valores padrão, e cada um pode ser alterado. Os pesos do Unity vêm de uma curva que fica plana até você editá-la. A escala de 1,5 compensa parte da velocidade que uma média longa perde. Ela não consegue devolver ao arremesso a direção certa.

Deck testou primeiro uma média, e os testadores jogavam com força extra, como se estivessem debaixo d'água. O pico era rápido o bastante, mas muitas vezes apontava na direção errada, porque uma amostra barulhenta decidia. Uma reta traçada pelas últimas medições funcionou melhor. O método desta lição une as duas ideias: encontra o momento mais rápido e depois ajusta uma reta ali.

## Teste

Isto é Python 3 sem pacotes. Ele balança um braço modelo, acrescenta 2 mm de ruído, varia cada soltura em 12 ms e conta quantos arremessos caem num peito de 0,9 m de largura.

```python
from math import cos, sin, pi, hypot, sqrt
from random import Random

HZ, G = 90, 9.81
REACH, SHOULDER, SWEEP, SWING = 0.6, 1.25, 2.4, 0.38
RIM, HALF = 0.4, 0.45                 # o peito: altura da borda, metade da largura

def hand(t):
    u = min(1, max(0, t / SWING))
    a = 112 * pi / 180 + SWEEP / 2 - SWEEP * u**3 * (10 - 15 * u + 6 * u * u)
    return REACH * cos(a), SHOULDER + REACH * sin(a)

def slope(s):
    """Reta de mínimos quadrados pelas amostras (t, x, y). Duas amostras dão a diferença entre elas."""
    mid = sum(p[0] for p in s) / len(s)
    tt = sum((p[0] - mid) ** 2 for p in s)
    return [sum((p[0] - mid) * p[k] for p in s) / tt for k in (1, 2)]

def last_frame(s):
    return slope(s[-2:])

def average(s, frames):
    a, b = s[-1 - frames], s[-1]
    return [(b[k] - a[k]) / (b[0] - a[0]) for k in (1, 2)]

def peak_fit(s, fit=5, back=8):
    lines = [slope(s[end - fit:end]) for end in range(len(s) - back, len(s) + 1)]
    top = max(lines, key=lambda v: hypot(*v))
    now = slope(s[-4:])
    return now if hypot(*now) < 0.35 * hypot(*top) else top   # a mão tinha parado

def landing(p, v):
    return p[0] + v[0] * (v[1] + sqrt(max(0, v[1]**2 + 2 * G * (p[1] - RIM)))) / G

def true_velocity(t, e=1e-5):
    a, b = hand(t - e), hand(t + e)
    return [(b[k] - a[k]) / (2 * e) for k in (0, 1)]

CHEST = landing(hand(SWING / 2), true_velocity(SWING / 2))
WAYS = {
    "last frame": last_frame,
    "average, 5 frames": lambda s: average(s, 5),
    "average, 0.25 s": lambda s: average(s, 22),
    "same, times 1.5": lambda s: [1.5 * c for c in average(s, 22)],
    "peak, then line": peak_fit,
}

def test(way, late_ms, noise_mm=2, throws=4000):
    r, hits, total = Random(1), 0, 0
    for _ in range(throws):
        release = SWING / 2 + r.gauss(late_ms, 12) / 1000
        t, s = -0.3 + r.random() / HZ, []
        while t <= release:
            x, y = hand(t)
            s.append((t, x + r.gauss(0, noise_mm) / 1000, y + r.gauss(0, noise_mm) / 1000))
            t += 1 / HZ
        v = way(s)
        hits += abs(landing(s[-1][1:], v) - CHEST) < HALF
        total += hypot(*v)
    return f"{100 * hits / throws:4.0f}% {total / throws:4.1f} m/s"

print(f"{'release is late by':20}" + "".join(f"{ms:>9} ms   " for ms in (0, 30, 60)))
for name, way in WAYS.items():
    print(f"{name:20}" + "  ".join(test(way, ms) for ms in (0, 30, 60)))
```

Ele imprime:

```text
release is late by          0 ms          30 ms          60 ms   
last frame            68%  7.0 m/s    22%  6.9 m/s     0%  6.2 m/s
average, 5 frames     57%  6.4 m/s    84%  6.8 m/s    10%  6.6 m/s
average, 0.25 s        0%  2.6 m/s     0%  3.3 m/s     0%  3.8 m/s
same, times 1.5        0%  4.0 m/s     0%  5.0 m/s    22%  5.8 m/s
peak, then line       75%  6.6 m/s    86%  7.0 m/s    69%  7.0 m/s
```

Leia primeiro a segunda linha. A média curta parece excelente com 30 ms. As amostras dela têm em média 28 ms de idade, então o atraso delas cancela o atraso do dedo por sorte. Outro jogador, ou outro gatilho, tem outro atraso, e com 60 ms o mesmo código acerta um arremesso em dez. A última linha não vence por muito em todos os casos. Ela vence por continuar utilizável nas três colunas.

Nosso movimento é curto e uniforme, o que prejudica a média de 0,25 s. Um arremesso lento por baixo perde menos. Use o formato da tabela e meça os seus próprios números: grave arremessos reais num headset com os seus tempos, e rode cada estimador sobre a mesma gravação.

## Meça a mão, não o martelo

Um objeto rígido gira além de se mover. Um ponto a uma distância r da mão tem a velocidade da mão mais a velocidade angular vezes r. Um pulso consegue girar a 10 radianos por segundo sem esforço. Um objeto segurado a 30 cm então se move a 3 m/s enquanto a mão está parada.

Isso é física correta, e parece errado. Os músculos do jogador conhecem o peso do controle, não o do martelo na tela. Por isso Deck mede no centro de massa do próprio controle. Se o seu jogo quer que ferramentas pesadas balancem como as reais, use o centro do objeto de propósito, e avise o jogador com som e háptica.

## Do ambiente para o mundo

O OpenXR devolve uma velocidade no espaço que você pedir, que normalmente é a área de jogo. O jogo pode ter girado e movido essa área desde então. Gire a velocidade pelo rig e depois some a velocidade do próprio rig, se o jogador estiver andando ou montado. A velocidade angular precisa da mesma rotação. O OpenXR também marca um sinalizador para cada uma das duas quando ela é válida. Se um sinalizador estiver ausente, use o seu próprio histórico em vez de zero.

## Quando dá errado

| O que você vê | Causa provável | Correção |
| --- | --- | --- |
| Todo arremesso sai curto | A janela alcança o início lento | Olhe para trás até o pico; leia menos amostras |
| Os arremessos vão baixo demais ou para o chão | O solte é detectado tarde | Eleve o limite do gatilho; olhe para trás |
| Mesmo movimento, distâncias diferentes | Duas amostras barulhentas decidem a velocidade | Ajuste uma reta por cerca de cinco |
| Um arremesso forte manda as coisas para o outro lado da sala | A velocidade é medida no objeto | Meça no controle |
| Coisas saem voando quando são largadas | A busca para trás encontra um movimento rápido anterior | Compare com a velocidade no momento da soltura |
| O objeto cai reto para baixo | O corpo ainda estava cinemático, ou as duas últimas amostras eram a mesma pose | Torne-o dinâmico primeiro; pule poses repetidas |
| Os arremessos giram junto com o jogador | O espaço de rastreamento foi usado como espaço do mundo | Gire pelo rig |
