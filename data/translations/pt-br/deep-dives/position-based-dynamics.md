## Quando oito passadas deixam uma mola rígida demais

Você ajusta uma lanterna pendurada até que o cabo estique 2 cm. Depois alguém aumenta o orçamento de passadas do solver para manter unida a ponte ao lado. A lanterna volta quase inteira até o gancho. Por que a ponte deveria mudar o material do cabo?

Comece com um caso que dá para conferir à mão. Uma lanterna de 1 kg pende de um gancho fixo, numa mola de 1 m. Considere a gravidade como 10 m/s². Em repouso, a mola puxa para cima com 10 N. Uma rigidez de 500 N/m dá um alongamento de 10 / 500 = 0,02 m. Inverta essa rigidez para obter a ==complacência==, 0,002 m/N. Esse número diz quantos metros cada newton consegue esticar a mola.

## Preveja uma posição, depois corrija

Meça a distância para baixo a partir do gancho. Escreva o ==erro de restrição== como `C = y - 1`. No primeiro passo de 60 Hz, a gravidade soma 0,1667 m/s à velocidade para baixo. A posição prevista é 1,002778 m. Uma projeção rígida apagaria toda a folga de 2,778 mm. Para esta mola, você quer deixar algum alongamento.

No XPBD, a complacência é multiplicada pelo quadrado do passo de tempo. A 60 Hz, o valor escalado é `alpha = 0.002 × 60² = 7.2`. Para uma única massa se movendo ao longo da mola, o gradiente é 1. O gancho contribui com zero de massa inversa. Com massa inversa `w`, a correção é

```text
change = (-C - alpha * lambda) / (w + alpha)
y      = y + w * change
lambda = lambda + change
```

O ==multiplicador== começa em zero. A primeira correção sobe a lanterna cerca de 0,339 mm, deixando 2,439 mm de alongamento. Faça uma segunda passada. O termo `alpha * lambda` agora vale cerca de −2,439 mm. Ele cancela exatamente o erro restante neste exemplo linear. Sem o multiplicador, cada passada extra remove mais alongamento.

## Rode o experimento

Este programa completo em Python 3 roda 12 segundos de movimento. As colunas são a frequência, o número de passadas, o alongamento final em milímetros, a força da mola para cima em newtons e o alongamento com o erro de reset proposital. O passo em si amortece as oscilações, então a espera deixa a mola assentar.

```python
def hang(hz, passes, forget=False):
    h = 1 / hz
    w = 1.0              # inverse mass, 1/kg
    rest = 1.0           # m
    compliance = 0.002   # m/N
    alpha = compliance / (h * h)
    y, v = rest, 0.0
    for _ in range(12 * hz):
        old = y
        v += 10 * h
        y += v * h
        lam = 0.0
        for _ in range(passes):
            if forget:
                lam = 0.0
            change = (-(y - rest) - alpha * lam) / (w + alpha)
            y += w * change
            lam += change
        v = (y - old) / h
    return 1000 * (y - rest), -lam / (h * h)

for hz in (30, 60, 120):
    for passes in (1, 4, 8):
        mm, force = hang(hz, passes)
        broken, _ = hang(hz, passes, True)
        print(hz, passes, round(mm, 3), round(force, 3), round(broken, 3))
        assert abs(mm - 20) < 0.01 and abs(force - 10) < 0.01
```
```plain
Pendura um peso numa corda elástica, para ver se ela estica o mesmo em todo quadro.

1. Em cada passo, a gravidade puxa o peso para baixo. Depois a corda o puxa de volta, até onde a sua maciez permite.
2. A puxada se repete 1, 4 ou 8 vezes por passo. A corda registra quanto puxou neste passo.
3. Com esse registro, o peso sempre fica 20 mm mais abaixo. Isso está certo: 10 newtons, numa corda que cede 2 mm por newton.
4. A mesma execução sem o registro dá uma resposta diferente para cada número de repetições. A 60 passos por segundo, a corda dá 20 mm com uma repetição, 4 mm com quatro e 1,5 mm com oito.
```

| Frequência | Passadas | Alongamento correto | Reset a cada passada |
| --- | --- | --- | --- |
| 30 Hz | 4 | 20.000 mm | 2.288 mm |
| 60 Hz | 1 | 20.000 mm | 20.000 mm |
| 60 Hz | 4 | 20.000 mm | 4.071 mm |
| 120 Hz | 4 | 20.000 mm | 4.747 mm |

O sinal na estimativa de força importa. Aqui, para baixo é positivo, então um multiplicador negativo puxa para cima. Dividir a sua magnitude por `h²` dá a estimativa de força. Se a posição parecer plausível, mas essa estimativa errar 10 N, verifique as unidades e o ponto de reset.

## Recoloque os outros vínculos

Uma ponte compartilha partículas entre restrições. Corrigir uma aresta move o ponto final de uma vizinha e muda o erro dessa vizinha. Mantenha um multiplicador por aresta. Zere-os uma vez por ==substep==, revisite as arestas em cada passada e depois reconstrua a velocidade a partir das posições corrigidas e das anteriores. Pontos presos têm massa inversa zero. Proteja contra arestas de comprimento zero antes de normalizar uma direção.

Compare quatro passadas a 60 Hz com uma passada a 240 Hz. Cada uma visita uma aresta 240 vezes por segundo. A segunda prevê posições e reconstrói a velocidade quatro vezes mais vezes. Use 1/240 no termo de complacência para essa execução. Meça também o pico durante o primeiro balanço, não só o alongamento final. Mesmo um resultado estático perfeito deixa erros de integração temporal e de acoplamento para investigar.

## Leia a derivação

[Müller e colegas](https://matthias-research.github.io/pages/publications/posBasedDyn.pdf) mostram o laço de previsão e projeção. [Macklin, Müller e Chentanez](https://matthias-research.github.io/pages/publications/XPBD.pdf) derivam a atualização complacente para restrições gerais. [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf) testa como gastar o mesmo orçamento de projeção em passos menores afeta sistemas acoplados.
