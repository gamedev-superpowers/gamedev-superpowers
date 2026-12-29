## Um espelho numa sala sem sombras

Preencha cada direção de chegada da luz com uma unidade de radiância. Dê a um espelho refletância um em todos os ângulos. Se você deixar o espelho rugoso, mais direções contribuem para o reflexo. Todas essas direções mostram a mesma sala branca, então o espelho deveria continuar branco.

Isso é um ==teste de forno branco==. Leia o resultado em luz linear, antes da exposição ou do mapeamento para o display. Uma curva de tom pode esconder tanto a perda de energia quanto valores acima de um.

## Para onde foi a luz que faltou

Um modelo microfacet de espalhamento simples acompanha uma reflexão em um microespelho. Alguns desses caminhos atingem outra facete antes de chegar à câmera. O mascaramento e o sombreamento de Smith levam essa obstrução em conta. Uma superfície sem perdas refletiria de novo a luz bloqueada. Parar na primeira interação perde esses caminhos.

Para uma direção de visão, integre o BRDF vezes o fator de área projetada sobre todas as direções da luz. O resultado é o ==albedo direcional== E. Um valor de 0,7 significa que 30% da resposta da sala branca está faltando neste modelo, neste ângulo.

Olhar direto para a normal torna este teste especialmente fácil de reproduzir. Seja μ o cosseno do ângulo da luz. Todo azimute dá a mesma resposta, então o círculo inteiro fornece um fator de 2π. O vetor de meio caminho tem componente normal ao quadrado (1 + μ) / 2. Com o Fresnel fixo em um, a distribuição GGX D e a visibilidade Smith correlacionada V dão o integrando.

```text
E = 2π integral de 0 a 1 de D × V × μ dμ
alpha = roughness²
D = alpha² / (π × (1 + (alpha² − 1) × (1 + μ) / 2)²)
V = 0.5 / (μ + sqrt(μ² × (1 − alpha²) + alpha²))
```

Com rugosidade 1, D vira 1 / π e V vira 0,5 / (μ + 1). A integral se reduz à área sob μ / (μ + 1), que é **1 − ln 2**, cerca de 0,30685. É uma verificação independente útil para uma implementação de shader.

## Rode um forno sem renderer

Este programa em Python 3 usa o ponto médio de cada intervalo em μ. Ele calcula E numa grade grossa e testa a compensação numa grade bem mais fina. Uma consulta imprecisa aparece mesmo quando o código que a aplica está correto.

```python
from math import log, pi, sqrt

def furnace(roughness, steps):
    a2 = roughness ** 4
    total = 0.0
    for k in range(steps):
        mu = (k + 0.5) / steps
        nh2 = (1 + mu) / 2
        D = a2 / (pi * (1 + (a2 - 1) * nh2) ** 2)
        V = 0.5 / (mu + sqrt(mu * mu * (1 - a2) + a2))
        total += D * V * mu
    return 2 * pi * total / steps

for roughness in (0.1, 0.25, 0.5, 0.75, 1.0):
    table = furnace(roughness, 512)
    reference = furnace(roughness, 131072)
    corrected = reference / table
    print(f"{roughness:.2f}  {table:.5f}  {reference:.5f}  {corrected:.5f}")

assert abs(furnace(1.0, 4096) - (1 - log(2))) < 1e-8
```
```plain
Coloca um material brilhante numa sala em que cada parede brilha igualmente. Um material que não perde luz ficaria exatamente tão claro quanto as paredes. Esta fórmula sai mais escura.

1. Percorra todas as direções de onde a luz pode vir, e some o que o material devolve.
2. Uma superfície rugosa tem pequenas colinas que atrapalham umas às outras. A fórmula descarta a luz que atinge uma segunda colina, embora ela na verdade quicasse e saísse. A superfície mais rugosa mantém só 31%.
3. Imprima o resultado de cinco superfícies, uma vez com 512 passos e outra com 131.072. Para uma superfície muito lisa, 512 passos são poucos, porque eles perdem o seu brilho estreito.
4. A última coluna divide o valor exato pelo rugoso. Deveria dar 1. Para a superfície mais lisa dá 2,7, e uma compensação baseada nisso deixaria o material claro demais.
```

As colunas são rugosidade, E grosso, E fino e o resultado corrigido. Com rugosidade 0,1, um espelho quase liso parece precisar de uma compensação enorme. A integração grossa perdeu o pico estreito. Aumentar as dimensões da textura de consulta, por si só, não corrige uma integral imprecisa em cada entrada. Concentre as amostras em volta do pico, ou use uma regra de quadratura melhor.

A demo faz a média sobre o **disco projetado** de uma esfera. Os pixels dela cobrem muitos ângulos de visão, então a média da esfera mais rugosa difere dos 30,7% medidos no centro.

## Duas formas de devolver a energia

Kulla e Conty somam uma resposta ampla, construída a partir da energia que falta tanto na direção de chegada quanto na de saída. Para um refletor isotrópico sem perdas, use a média ponderada pelo cosseno, Eavg, da tabela sobre os ângulos de visão.

```text
Eavg = 2 integral de 0 a 1 de E(μ) × μ dμ
BRDF extra = (1 − E(luz)) × (1 − E(visão)) / (π × (1 − Eavg))
```

Integre esse lóbulo extra sobre as direções de chegada e o primeiro fator contribui com π × (1 − Eavg). O denominador se cancela, deixando exatamente o 1 − E(visão) que faltava. Pule o termo extra quando não há perda mensurável. Perto de Eavg = 1 a fórmula pode dividir dois números minúsculos.

A aproximação mais curta da lição reescala a resposta que já existe. Para Fresnel unitário, a escala é 1 / E(visão). Os dois métodos podem devolver branco no forno e ainda assim mostrar realces diferentes sob uma lâmpada pequena que se move. Compare as duas cenas. Um metal colorido absorve parte da energia a cada interação, e forçar todos os canais de volta para branco apagaria a cor do material.

Eric Heitz deriva os [termos de mascaramento e sombreamento](https://jcgt.org/published/0003/02/03/paper.pdf). Kulla e Conty apresentam o lóbulo extra em [Revisiting Physically Based Shading at Imageworks](https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_slides_v2.pdf). Emmanuel Turquin analisa a [compensação prática por reescala](https://blog.selfshadow.com/publications/turquin/ms_comp_final.pdf).
