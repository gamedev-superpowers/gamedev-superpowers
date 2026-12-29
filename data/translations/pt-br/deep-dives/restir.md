## Uma placa brilhante atrás de um pilar

Em um ponto da calçada, quatro luzes somariam 1, 2, 5 e 12 unidades de luz. Um pilar esconde a lâmpada de cinco unidades, então a resposta certa é 15. Quatro raios de sombra, um para cada luz, a encontrariam. Suponha que você possa pagar só um.

Escolha uma luz ao acaso, verifique se ela está visível e multiplique o que ela soma por quatro. Os resultados possíveis são 4, 8, 0 e 48, e a média deles é 15. Então o método está certo em média. Dois pixels vizinhos ainda podem diferir por um fator de doze, mesmo que ambos tenham escolhido uma luz visível.

Estimar quão brilhante uma luz seria sem sombras custa pouco, e ajuda a decidir para onde enviar o raio. Depois você precisa corrigir pela escolha. Se você escolher mais vezes a placa brilhante e ainda multiplicar por quatro, a calçada fica brilhante demais.

## Escolha um candidato sem guardar a lista

Chame de ==alvo== a estimativa de brilho sem sombras. Cada luz sorteada é um candidato, e seu peso é o alvo dividido pela probabilidade de tê-la sorteado. Quando as quatro luzes são igualmente prováveis, os pesos são 4, 8, 20 e 48. Um ==reservatório== guarda o vencedor até o momento, a soma de todos os pesos e a contagem M de candidatos.

Suponha que você sorteie primeiro a placa com 12 unidades e depois a lâmpada com duas. A placa vence o primeiro sorteio. A lâmpada a substitui com probabilidade 8 / 56. Se você sortear em seguida a lâmpada com cinco unidades, ela substitui o vencedor, seja ele qual for, com probabilidade 20 / 76. A placa sobrevive aos dois sorteios com probabilidade (48 / 56) × (56 / 76), que é exatamente 48 / 76. Você pode esquecer os sorteios anteriores.

Dentro dessa lista, cada candidato vence na proporção do seu peso. Para transformar o vencedor em uma estimativa da luz, multiplique o que ele realmente soma, sombras incluídas, pela ==normalização== W.

```text
W = sum of weights / (M × target of winner)
estimate = W × visible contribution of winner
```

O que o vencedor realmente soma é zero ou o seu alvo. Depois desses três sorteios, o resultado é zero ou 76 / 3, cerca de 25,3, bem acima de 15. Uma lista curta isolada é ruidosa. O que conta é que a média de muitas listas independentes dê 15.

## Reaproveite o vencedor do frame anterior

O reservatório do frame anterior pode representar quatro sorteios. Quatro sorteios novos junto com aquele vencedor antigo representam oito. O vencedor antigo entra na nova seleção com o seu alvo sob a iluminação atual, vezes o seu W antigo, vezes o seu M antigo. Se a iluminação não mudou, isso devolve a soma de pesos antiga.

Você pode experimentar em Python 3. O programa preenche o reservatório antigo sob um conjunto de lâmpadas e sombras, e depois sob outro. Ele compara a média com a resposta exata e gasta um teste de visibilidade por estimativa. Cada tentativa começa com um histórico próprio, então a dispersão impressa é fácil de interpretar.

```python
from random import Random
from statistics import fmean, pstdev

rng = Random(2020)
old = (12, 2, 5, 1)
now = (1, 2, 5, 12)
visible = (1, 1, 0, 1)

def select(target, fresh, history=None):
    winner, total, count = None, 0.0, 0

    def offer(light, weight, represented):
        nonlocal winner, total, count
        count += represented
        total += weight
        if rng.random() * total < weight:
            winner = light

    for _ in range(fresh):
        light = rng.randrange(len(target))
        offer(light, target[light] * len(target), 1)
    if history is not None:
        light, W, M = history
        offer(light, target[light] * W * M, M)

    # Toda lâmpada tem alvo positivo aqui.
    return winner, total / (count * target[winner]), count

def estimate(fresh, reuse):
    previous = select(old, 4) if reuse else None
    light, W, M = select(now, fresh, previous)
    assert M == fresh + (4 if reuse else 0)
    return now[light] * visible[light] * W

exact = sum(a * b for a, b in zip(now, visible))
for fresh, reuse in [(1, False), (4, False), (4, True)]:
    samples = [estimate(fresh, reuse) for _ in range(50000)]
    mean, sigma = fmean(samples), pstdev(samples)
    print(fresh, reuse, round(mean, 2), round(sigma, 2))
    assert abs(mean - exact) < 5 * sigma / len(samples)**0.5
```
```plain
Escolhe uma lâmpada entre muitas ao acaso, prefere as brilhantes e também usa a escolha do frame anterior.

1. Olhe algumas lâmpadas ao acaso, uma após a outra. Cada uma pode substituir a escolha atual, e uma brilhante tem mais chance. Assim, só uma lâmpada precisa ser lembrada.
2. A escolha do frame anterior entra como mais um candidato. Ela conta tanto quanto todas as lâmpadas de onde foi escolhida.
3. Só então verifique se a lâmpada escolhida pode ser vista daqui. Essa é a parte cara.
4. O teste repete isso 50.000 vezes. A média está certa em todos os casos. Neste teste, as luzes mudaram desde o frame anterior, então a escolha antiga deixa os resultados individuais menos estáveis, não mais.
```

## Quando um vencedor antigo acrescenta ruído

O último número de cada linha impressa é o desvio padrão de uma única estimativa. A iluminação antiga deste programa favorece a lâmpada errada. Às vezes o reservatório antigo guarda a placa que antes estava fraca e agora está doze vezes mais brilhante. O peso grande dela pode tornar o resultado mais ruidoso com reuso do que sem. Defina `old = now` e compare de novo. Encontrar o pixel certo no frame anterior não ajuda quando a própria luz mudou.

Verifique três coisas ao passar deste programa para uma imagem como a da demo:

- Toda lâmpada pode ser escolhida. No programa, cada lâmpada útil tem alvo positivo nos dois frames. Se o amostrador antigo nunca pudesse escolher uma lâmpada que acabou de aparecer, a fusão simples acima daria um resultado errado. Descarte o histórico que não se encaixa. Conte os sorteios com peso zero, e trate o reservatório vazio antes de dividir.
- A sombra é testada de novo. Trace o raio da superfície atual até o vencedor final. Se você reutilizar a visibilidade do frame anterior, o pilar deixa um rastro brilhante. Com luz RGB, um único número pode servir como alvo, enquanto o resultado final mantém os três canais.
- As amostras dependem umas das outras. Frames seguidos compartilham vencedores. M conta os candidatos que um vencedor representa, e depois de muitas rodadas de reuso uma observação antiga pode ter grande influência. A demo limita a contagem do histórico a oito vezes o número de candidatos novos. Suas superfícies não se movem, então ela mostra só o reuso ao longo do tempo. O reuso entre pixels vizinhos também precisa de uma verificação de que as superfícies são parecidas, e de uma correção de viés.

Bitterli e colegas derivam essas fórmulas e comparam variantes com e sem viés, em [Spatiotemporal reservoir resampling for real-time ray tracing with dynamic direct lighting](https://research.nvidia.com/publication/2020-07_spatiotemporal-reservoir-resampling-real-time-ray-tracing-dynamic-direct). A [implementação RTXDI](https://github.com/NVIDIA-RTX/RTXDI) separa a geração de candidatos, o reuso e o sombreamento.
