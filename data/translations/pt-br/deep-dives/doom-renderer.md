## Uma escada é uma obstrução parcial

Ande em direção aos degraus listrados. Você vê o espelho do degrau, a parte de baixo da porta baixa e uma parede além dos dois. Um renderizador que para na primeira parede perde a sala. Um renderizador que simplesmente continua pintando deixa a sala cobrir a escada.

Um raycaster em grade poderia parar no primeiro bloco opaco de cada coluna. O DOOM projetava cada parede em um intervalo de colunas. Com o intervalo inteiro na mão, o renderizador podia descartar uma parede escondida antes de tocar em um único texel. Os testes de oclusão modernos fazem a mesma pergunta: a geometria mais próxima cobre a área inteira que este objeto poderia ocupar?

Defina **Seg limit** como 1. O percurso para. Cada clique para a direita admite mais um segmento de parede projetado, ou ==seg==. O caminho vermelho vai da raiz da árvore até a sala atual. A aresta correspondente no mapa se projeta na barra vermelha acima da vista. Quando um seg aparece como **hidden**, cada coluna sob essa barra já tinha sido selada antes, e o renderizador pode pular o seg inteiro. Observe a linha verde abaixo da imagem. Uma coluna só fica verde quando uma parede sólida a sela. Com zero, você vê o quadro completo com um destaque que percorre a tela.

O mapa, as texturas e os números abaixo são exemplos didáticos originais. A história do design vem das [notas de lançamento de John Carmack](https://github.com/id-Software/DOOM), do [pós-mortem de Hall e Romero](https://www.gdcvault.com/play/1014627/ClassicGame-Postmortem) e do [Game Engine Black Book: DOOM, de Fabien Sanglard](https://fabiensanglard.net/gebbdoom/).

## Estabeleça uma ordem antes de pintar

Um ==sector== fornece as alturas do piso e do teto, a iluminação e os materiais das superfícies. Um sector pode ter formato irregular. Cortar o plano em pedaços convexos nos dá os ==subsectors==. Um segmento em uma fronteira compartilhada pode ter outro sector atrás dele. Compare as alturas dos dois lados para descobrir quanto dessa fronteira você consegue ver através.

Por que se preocupar com os cortes? Um raio que começa do seu lado de uma linha divisória reta precisa atravessar a sua metade do mapa antes de entrar na outra metade. Ele não pode voltar pela mesma linha. Repita o argumento dentro de cada metade e você tem a regra de percurso de uma ==binary space partition== (BSP).

O navegador constrói uma árvore encontrando cortes horizontais ou verticais entre as salas. Cada sala aqui já é convexa. O DOOM clássico usava nós pré-construídos e lidava com paredes inclinadas e arestas divididas. Veja [R_RenderBSPNode](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) para o teste extra que pode pular o filho distante quando sua caixa delimitadora está escondida.

## Trabalhe uma coluna à mão

Use a imagem de 200 × 140 da demo, uma distância focal de 118 pixels e um olho 1,14 unidade acima do primeiro piso. Um ponto na altura h e na profundidade d à frente se projeta nesta linha, medida de cima para baixo:

```text
row = 70 + (1.14 - h) × 118 / d
```

Fique a 4 unidades do primeiro degrau. A abertura começa na altura 0,22 e termina em 2,40. O topo dela se projeta em 32,83, e a base em 97,14. Um pixel é amostrado no seu centro, então as linhas cujos centros caem dentro da abertura são 33 até 96. Guarde isso como o ==intervalo semiaberto== [33, 97). A próxima parede só pode reduzir essa janela.

Um outro registro, ==solidsegs==, guarda intervalos horizontais de colunas seladas. Suponha que um pilar sólido tenha coberto as colunas [3, 6). Uma parede mais distante se projeta em [1, 10). Subtraindo o pilar primeiro, o trabalho que sobra é [1, 3) e [6, 10). Só junte uma parede à lista se ela bloquear a abertura inteira. Veja os caminhos de passagem separada e sólida em [r_bsp.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) e os recortes verticais em [r_segs.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_segs.c).

## Rode um experimento completo de visibilidade

Salve isto como `window.py` e rode com Python 3. Ele recebe as arestas projetadas como entrada, para que você isole o recorte da projeção. As divisórias estão nas profundidades 3 e 6. O olho fica na profundidade 0. Um pilar próximo bloqueia algumas colunas, um degrau estreita as outras, e depois uma parede de fundo fecha os vãos restantes. As asserções pegam tanto pixels faltando quanto sobreposição acidental.

```python
width, height = 12, 8
image = [["."] * width for _ in range(height)]
top, bottom = [0] * width, [height] * width
solid = []
planes = {}

def visit(node, eye):
    if isinstance(node, list):
        yield from node
        return
    split, left, right = node
    near, far = (left, right) if eye < split else (right, left)
    yield from visit(near, eye)
    yield from visit(far, eye)

def exposed(a, b):
    for left, right in solid:
        if left >= b:
            break
        if a < left:
            yield a, left
        a = max(a, right)
    if a < b:
        yield a, b

def seal(a, b):
    merged = []
    for left, right in sorted(solid + [(a, b)]):
        if merged and left <= merged[-1][1]:
            merged[-1] = merged[-1][0], max(right, merged[-1][1])
        else:
            merged.append((left, right))
    solid[:] = merged

def put(x, y, value):
    assert image[y][x] == "."
    image[y][x] = value

# Each edge supplies left, right, opening or None, and paint.
pillar = (3, 6, None, "#")
step = (0, width, (2, 6), "+")
back = (0, width, None, "B")
tree = (3, [pillar], (6, [step], [back]))

for a, b, opening, paint in visit(tree, 0):
    for first, stop in exposed(a, b):
        for x in range(first, stop):
            for y in range(top[x], bottom[x]):
                if paint == "+" and y in (0, height - 1):
                    plane = "c" if y == 0 else "f"
                    planes.setdefault((plane, y), set()).add(x)
                elif opening is None or not opening[0] <= y < opening[1]:
                    put(x, y, paint)
            if opening:
                top[x] = max(top[x], opening[0])
                bottom[x] = min(bottom[x], opening[1])
    if opening is None:
        seal(a, b)
    print(paint, solid)

for (paint, y), columns in planes.items():
    start = None
    for x in range(width + 1):
        if x in columns and start is None:
            start = x
        if x not in columns and start is not None:
            for u in range(start, x):
                put(u, y, paint)
            start = None

assert solid == [(0, width)]
assert all("." not in row for row in image)
assert "".join(image[3]) == "BBB###BBBBBB"
for row in image:
    print("".join(row))
```
```plain
Como o DOOM desenha uma sala, em uma tela minúscula de 12 × 8 letras.

1. Percorra o nível do mais próximo para o mais distante.
2. Uma parede sólida preenche as colunas da tela e as fecha. Nada atrás dela pode ser desenhado ali.
3. Uma parede com abertura, como um degrau ou uma janela, deixa um vão nas suas colunas. As coisas atrás só aparecem nesse vão.
4. Piso e teto não são desenhados no caminho. Anote onde eles podem ser vistos, e preencha no fim, linha por linha.
5. As verificações garantem que nenhuma letra seja desenhada duas vezes e que nenhuma fique vazia.
```

O pilar sobrevive em todas as linhas. As duas linhas de sinais de mais emolduram os pixels B distantes. Troque a condição de selagem para sempre verdadeira e a parede de fundo desaparece. Esse é o bug da porta negra em miniatura.

## Transforme planos expostos em spans

O exercício marca uma linha de teto e uma linha de piso. O navegador marca cada pixel visível de cada plano. Um ==visplane== agrupa a cobertura por propriedades de superfície compartilhadas. O exemplo usa uma máscara separada para cada altura e orientação, porque cada orientação tem um único material e uma única configuração de luz. O [código de planos original](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_plane.c) também usa textura e luz como chave, e pode alocar outro registro quando os intervalos de colunas entram em conflito.

Percorra uma linha marcada da esquerda para a direita. Comece um ==span== no primeiro pixel coberto e pare no primeiro vão. Repita depois do vão. Pegar só a primeira e a última posição marcadas pintaria por cima do pilar.

Para uma câmera de nível, resolver a projeção anterior para a profundidade dá a mesma resposta ao longo de uma linha de um plano horizontal. Uma divisão dá a profundidade da linha. Cada pixel se desloca lateralmente em profundidade dividida pela distância focal, em unidades do mundo. O horizonte tem um denominador zero, então a demo usa uma altura par e amostra os centros dos pixels dos dois lados.

## Separe a iluminação da busca de textura

A demo guarda um índice de paleta para cada amostra do padrão. A distância escolhe um ==colormap==, uma tabela que traduz esse índice para uma cor sombreada. Desligue o escurecimento por distância. Os padrões ficam fixos enquanto as paredes distantes clareiam. A [configuração de iluminação original](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_main.c) usa tabelas separadas de distância e escala para planos e paredes.

Tente atravessar uma divisória e virar para trás. O filho próximo deve mudar, a sala visível deve continuar intacta, e a imagem com todos os degraus deve coincidir com um desenho sem interrupções. Se aparecer uma linha preta fina, verifique se arestas adjacentes arredondam o mesmo ponto projetado do mesmo jeito. Se a parede distante sobrescrever o degrau, inspecione os recortes verticais antes de mexer na árvore.
