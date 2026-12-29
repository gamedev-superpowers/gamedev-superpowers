## Por que uma costura fica branca

Pinte uma vela translúcida com dois triângulos. Cada fragmento soma 0,3 a um fundo preto. Uma linha atravessando a vela lê 0,6. Faça os dois triângulos rejeitarem amostras exatamente sobre a aresta e a linha passa a ler zero. Você precisa de um dono para cada amostra ao longo da diagonal compartilhada.

Comece com um quadrado 4 × 4. Seus cantos ficam em coordenadas inteiras, e o centro do pixel superior esquerdo fica em (0,5; 0,5). Uma diagonal de (0, 0) até (4, 4) passa por quatro centros. Contar os fragmentos antes da mistura isola a decisão de ==cobertura== do resto do shader.

| Política de aresta | Centros faltando | Acertos duplos | Fragmentos |
| --- | --- | --- | --- |
| Ambos aceitam zero | 0 | 4 | 20 |
| Ambos rejeitam zero | 4 | 0 | 12 |
| Top-left | 0 | 0 | 16 |

## Qual aresta é dona de uma amostra?

Percorra de A até B. A área com sinal do paralelogramo formado por AB e AP dá a ==função de aresta== em P. Com coordenadas em que Y cresce para baixo, triângulos no sentido horário têm área positiva com esta fórmula.

```text
E(A,B,P) = (Bx − Ax)(Py − Ay) − (By − Ay)(Px − Ax)
```

Andar um pixel para a direita subtrai do E a extensão em Y da aresta. Andar para baixo soma a extensão em X. Um rasterizador por software pode avaliar as três arestas uma vez no início de cada linha e avançar só com somas.

Dois vizinhos com enrolamento (winding) consistente percorrem a aresta compartilhada em sentidos opostos. A ==regra top-left== aqui aceita um empate em uma aresta voltada para cima ou em uma aresta horizontal que vai para a direita. Exatamente um sentido se qualifica. Trocar o eixo Y ou o enrolamento muda o sinal que você quer.

## Rode o teste de cobertura

Este programa em Python 3 dobra as coordenadas da tela. Os cantos inteiros viram pares e os centros de amostra viram ímpares. Os testes de aresta usam então aritmética inteira exata. As duas diagonais do quadrado precisam passar, e inverter o enrolamento da entrada precisa deixar a cobertura igual.

```python
def edge(a, b, p):
    return ((b[0] - a[0]) * (p[1] - a[1])
            - (b[1] - a[1]) * (p[0] - a[0]))

def owns(a, b):
    return a[1] > b[1] or (a[1] == b[1] and a[0] < b[0])

def weights(triangle, p, policy):
    a, b, c = triangle
    area = edge(a, b, c)
    if area == 0:
        return None
    if area < 0:
        result = weights((a, c, b), p, policy)
        return None if result is None else (result[0], result[2], result[1])
    values = []
    for start, end in ((b, c), (c, a), (a, b)):
        e = edge(start, end, p)
        allow = policy == "closed" or (policy == "top-left" and owns(start, end))
        if e < 0 or (e == 0 and not allow):
            return None
        values.append(e / area)
    return tuple(values)

def count(mesh, policy):
    hits = []
    for y in range(1, 8, 2):
        for x in range(1, 8, 2):
            hits.append(sum(weights(t, (x, y), policy) is not None for t in mesh))
    return hits.count(0), hits.count(2), sum(hits)

a, b, c, d = (0, 0), (8, 0), (8, 8), (0, 8)
for mesh in (((a, b, c), (a, c, d)), ((a, b, d), (b, c, d))):
    for policy in ("closed", "open", "top-left"):
        print(policy, count(mesh, policy))
    assert count(mesh, "top-left") == (0, 0, 16)
    assert count([t[::-1] for t in mesh], "top-left") == (0, 0, 16)

# Um ponto na aresta compartilhada. O primeiro triângulo fica com o empate.
lam = weights((a, b, c), (3, 3), "top-left")
clip_w = (1, 1, 4)
u = (0, 0, 1)
q = [l / w for l, w in zip(lam, clip_w)]
print("screen", sum(l * v for l, v in zip(lam, u)))
print("surface", sum(t * v for t, v in zip(q, u)) / sum(q))
```
```plain
Decide a qual triângulo um pixel pertence quando dois triângulos compartilham uma aresta.

1. Para cada aresta, descubra de que lado dela o pixel está. Um pixel do lado interno das três pertence ao triângulo.
2. Um pixel exatamente sobre a aresta compartilhada é o caso difícil. Se os dois triângulos ficarem com ele, ele é pintado duas vezes. Se nenhum ficar, há um buraco.
3. A regra: um triângulo fica com os pixels das suas arestas superior e esquerda, e abre mão das demais. Assim, exatamente um dos dois fica com o pixel.
4. O teste pinta um quadrado de dois triângulos com três regras. Aceitar todas as arestas pinta 4 pixels duas vezes, não aceitar nenhuma deixa 4 buracos, e a regra não deixa nem uma coisa nem outra.
5. No fim, um valor é misturado através do triângulo, uma vez na tela plana e outra levando a profundidade em conta. Os resultados são 0,375 e 0,13, e só o segundo está certo.
```

## Por que a faixa ainda desliza

Em (1,5; 1,5) na grade original, as ==coordenadas baricêntricas== são (0,625; 0; 0,375). Cada peso é o valor da aresta oposta dividido pela área total. O canto distante C contribui com 37,5% de uma rampa linear na tela.

Agora C tem W de clip igual a 4 e os outros cantos têm W igual a 1. Uma coordenada de textura pertence à superfície. Divida os pesos pelos respectivos valores de W e normalize. C passa a contribuir com 0,09375 / 0,71875, ou cerca de **13,04%**. Aplique essa correção nos UVs. A profundidade projetada Z/W já é linear sobre o triângulo na tela.

## Onde o teste deixa de funcionar

- Recorte antes de dividir por W. Um triângulo que cruza a câmera pode, de outro modo, projetar uma caixa enorme ou inverter o enrolamento.
- Compartilhe extremidades arredondadas iguais. Duas diagonais ligeiramente diferentes deixam uma fresta que nenhuma regra de empate exato consegue fechar. Bits fracionários extras ajudam com geometria em movimento, mas aumentam a faixa necessária para os produtos.
- Guarde os valores originais das arestas para a interpolação. Subtrair um de uma aresta inteira exclusiva é um teste de cobertura conveniente, mas também muda o peso se você reutilizar esse valor.
- Para MSAA, conte a posse em cada posição de amostra. Um pixel pode legitimamente conter amostras de dois triângulos.

A Microsoft documenta as [regras de cobertura do Direct3D](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-rasterizer-stage-rules). Fabian Giesen explica [faixas inteiras e precisão de subpixel](https://fgiesen.wordpress.com/2013/02/08/triangle-rasterization-in-practice/). Burns e Hunt usam o primitivo vencedor para [recuperar atributos em uma passagem posterior](https://jcgt.org/published/0002/02/04/paper.pdf).
