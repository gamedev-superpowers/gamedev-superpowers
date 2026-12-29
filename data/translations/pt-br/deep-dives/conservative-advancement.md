## Até onde um disco pode avançar com segurança?

Em um tick, um disco (puck) se move de `(0, 0.8)` até `(10, 0.8)` metros. Um poste fica em `(5, 0)`. O disco tem raio 0,2 m e o poste raio 0,8 m. As duas posições finais estão livres. Um raio que passa pelo centro do disco apenas tangencia o poste, mas o disco toca nele antes da metade do caminho.

Expanda o poste pelo raio do disco e trate o centro do disco como um ponto. O contato com este ==obstáculo expandido== acontece quando a distância do centro até o centro do poste é de 1 m. Na altura de 0,8 m, a distância horizontal até o poste no primeiro contato é `sqrt(1² − 0.8²) = 0.6` m. O centro percorre 4,4 m, então o ==tempo de impacto== exato é 44% do tick.

Essa fórmula do círculo serve de oráculo para testes. A pergunta interessante é como chegar perto quando tudo o que você tem é uma consulta de distância.

## Gaste apenas a folga

Deixe o tempo ir de 0 a 1 durante o tick. O ponto anda 10 m por unidade desse relógio. No início, a folga dele é `sqrt(5² + 0.8²) − 1`, cerca de 4,064 m. Mesmo que cada centímetro de movimento fechasse a folga, o ponto poderia percorrer essa distância sem bater. Avance até cerca de 0,4064 e meça de novo.

A nova folga é cerca de 0,231 m. O segundo avanço é de apenas cerca de 0,0231 do tick. Cada passo usa um ==limite de velocidade== válido para o avanço inteiro. A característica mais próxima pode mudar no caminho. Para uma translação reta contra um obstáculo fixo, a velocidade total ainda limita quão rápido a distância pode cair.

## Teste um quase-acerto e um tangenciamento

Rode isto com Python 3. A saída mostra a altura do tiro, o tempo de impacto analítico (se houver), o estado do solver, a fração alcançada e o número de consultas de distância. A ==tolerância de distância== de 0,1 mm deixa o solver aceitar uma folga positiva muito pequena.

```python
from math import hypot, sqrt

def cast(y, limit=24, tolerance=0.0001):
    t = 0.0
    for i in range(1, limit + 1):
        gap = hypot(10 * t - 5, y) - 1
        if gap <= tolerance:
            return "contact", t, i
        safe = gap / 10
        if safe > 1 - t:
            return "clear", 1.0, i
        t += safe
    return "unresolved", t, limit

for y in (0.0, 0.8, 0.999, 1.0, 1.2):
    exact = (5 - sqrt(1 - y*y)) / 10 if y <= 1 else None
    status, t, samples = cast(y)
    print(y, exact, status, round(t, 6), samples)
    if exact is not None:
        assert status != "clear" and t <= exact + 1e-12

assert cast(0.8)[0] == "contact"
assert cast(1.0)[0] == "unresolved"
assert cast(1.2)[0] == "clear"
```
```plain
Move um ponto em direção a um círculo sem nunca atravessá-lo.

1. Meça a folga até o círculo. O ponto não pode tocar o círculo antes de ter andado essa distância, em qualquer direção. Então esse trecho é seguro.
2. Ande essa distância, meça de novo e repita. Os passos ficam menores conforme a folga diminui.
3. Uma folga abaixo de 0,0001 conta como contato. Se o próximo passo seguro passa do fim do caminho, o caminho está livre. Depois de 24 passos sem resposta, diga isso em vez de chutar.
4. Teste cinco caminhos, de um acerto no meio até uma passagem livre, e compare com a resposta exata da geometria. Os caminhos que só tangenciam o círculo esgotam os passos.
```

| Altura | Primeiro acerto analítico | Resultado com no máximo 24 amostras |
| --- | --- | --- |
| 0 m | 0.4 | Contato em 0.4 após 2 amostras |
| 0.8 m | 0.44 | Contato em 0.439985 após 10 amostras |
| 0.999 m | 0.495529 | Indeterminado em 0.491851 |
| 1 m | 0.5 | Indeterminado em 0.492728 |
| 1.2 m | None | Livre após 11 amostras |

Em uma tangente, o disco está quase deslizando ao longo do círculo expandido. Cada nova folga é minúscula comparada com a distância que falta no caminho. Uma tolerância espacial pequena pode, portanto, esconder um erro bem maior no tempo de impacto. Um quase-acerto dentro da tolerância pode até contar como contato. Escolha a tolerância pensando no tamanho da menor característica relevante.

## O que fazer quando o laço para

Um resultado "livre" exige prova de que o caminho que sobra não consegue fechar a folga. O teste de maior estrito deixa disponível um acerto exato na ponta do caminho para inspeção. Um resultado ==indeterminado== dá uma fração segura. Você pode parar ali, subdividir o intervalo ou recorrer ao cast analítico para círculos. Tratá-lo como livre deixa passar os tiros mais difíceis.

Se as duas formas se movem, use a magnitude da velocidade relativa entre elas. Para rotação, um ponto a 2 m de um bastão que gira a 3 radianos por segundo pode se mover a 6 m/s mesmo com o centro parado. Some um termo de velocidade angular vezes o raio máximo para cada corpo que gira. Mantenha as unidades consistentes. Um limite em metros por segundo precisa de um intervalo em segundos. Se o limite for zero, teste a sobreposição inicial antes de devolver "livre".

[Continuous Collision, de Erin Catto](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf) discute as escolhas por trás das buscas práticas de tempo de impacto. Leia o [código de distância e cast de forma do Box2D](https://raw.githubusercontent.com/erincatto/box2d/main/src/distance.c) para ver como um solver convexo acompanha as características separadoras e trata a terminação.
