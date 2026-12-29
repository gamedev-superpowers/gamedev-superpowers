## Quanto muda quando você vira a cabeça?

Pare a lâmpada na demo. A parede continua iluminada mesmo quando a contagem de reconstruções cai a zero. Agora mova a lâmpada pelos tijolos e de volta. Preste atenção na parede que ela acabou de deixar. Um pedaço precisa de trabalho tanto quando perde luz quanto quando ganha luz.

O truque do renderer por software do Quake foi guardar a iluminação no ==espaço da superfície==. Pinte a luz nos texels da própria parede. Um ponto de vista diferente pode amostrar essas mesmas cores em novas posições. Guardar um retângulo da tela falharia assim que a câmera se movesse.

## Rejeite salas, depois escolha uma superfície

Um compilador de mapas pode calcular um ==conjunto potencialmente visível== (PVS) conservador para cada região. Se uma região não pode ser vista de lugar nenhum da folha atual da câmera, as superfícies dela não precisam de trabalho. Michael Abrash descreve a geometria e o trade-off de armazenamento em [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html).

Escolha outra sala da câmera. A demo usa uma faixa de cinco salas e uma pequena tabela de visibilidade escrita à mão. Uma sala cinza fica fora do conjunto candidato. Um candidato ainda precisa de um teste de visibilidade num renderer completo. Uma porta fechada pode esconder todos os tijolos dessa sala.

A distância também afeta qual cópia de uma parede você precisa. Um ==nível de mip== é uma versão progressivamente menor da textura. Uma imagem de perto guardada em cache pode ser uma má correspondência para o trabalho necessário do outro lado de um pátio. O Quake mantinha slots de cache separados para níveis diferentes. Com a lâmpada parada, ative **Half-size mip**. Cada patch de 48 × 48 agora precisa só de 24 × 24 texels, um quarto do trabalho num erro de cache. Volte. O patch em tamanho cheio continua no próprio slot, então o contador não deve mostrar novas construções.

## Ilumine a argamassa sem guardar uma segunda parede

Em [Quake’s Lighting Model: Surface Caching](https://valvedev.info/archives/abrash/chap68.html), Abrash descreve uma amostra de luz a cada 16 pixels de textura nas duas direções. Um ==lightmap== com amostras grossas é viável porque grande parte da mudança de iluminação é lenta comparada com o detalhe nítido de um tijolo.

Considere um patch de 32 × 32 neste exercício. Dois intervalos de 16 precisam de três amostras em cada eixo, contando a borda final. Isso dá nove valores de luz para 1.024 texels. Num ponto na metade horizontal e na metade vertical de uma célula, os quatro valores dos cantos contribuem igualmente. Se forem 40, 80, 120 e 160, a luz interpolada é 100. Um texel cinza de 204 vira 80 depois de multiplicado por 100 e dividido por 255. O Quake usava uma consulta de paleta. A aritmética aqui torna o teste fácil de inspecionar.

## Rode um cache que pega uma lâmpada que sai

Salve o programa como `patch.py` e rode com Python 3. Ele usa bytes em tons de cinza, uma parede e um padrão fixo de luz. Os dois níveis de mip compartilham as mesmas amostras de luz no espaço do mundo. O caminho lento calcula uma referência nova toda vez, para conferir o caminho otimizado.

```python
from collections import Counter

samples = [[40, 80, 100], [120, 160, 100], [64, 80, 64]]
cache = {}
stats = Counter()

def mix(a, b, t):
    return a + (b - a) * t

def light(x, y):
    i, j = x // 16, y // 16
    u, v = x % 16 / 16, y % 16 / 16
    a = mix(samples[j][i], samples[j][i + 1], u)
    b = mix(samples[j + 1][i], samples[j + 1][i + 1], u)
    return mix(a, b, v)

def build(mip, style, lamp):
    data = bytearray()
    stride = 1 << mip
    for y in range(0, 32, stride):
        for x in range(0, 32, stride):
            base = 96 if x % 8 == 0 or y % 8 == 0 else 204
            extra = 0
            if lamp is not None:
                extra = max(0, 96 - 5 * (abs(x - lamp) + abs(y - 16)))
            level = min(255, light(x, y) * style + extra)
            data.append(int(base * level / 255))
    return bytes(data)

def draw(mip, style, lamp):
    key = (style, lamp)
    old = cache.get(mip)
    if old is None or old[0] != key:
        cache[mip] = (key, build(mip, style, lamp))
        stats["builds"] += 1
    else:
        stats["hits"] += 1
    result = cache[mip][1]
    assert result == build(mip, style, lamp)
    return result

assert light(8, 8) == 100
baseline = draw(0, 1, None)
assert draw(0, 1, None) == baseline
assert draw(0, 1, 12) != baseline
assert draw(0, 1, None) == baseline
assert len(draw(1, 1, None)) == 256
assert draw(0, 1, None) == baseline
assert draw(0, 0.5, None) != baseline
assert stats == {"builds": 5, "hits": 2}
print(stats, sum(len(entry[1]) for entry in cache.values()))
```
```plain
O Quake pinta a luz numa parede uma vez e guarda o resultado. Não a recalcula para cada quadro.

1. A luz só é conhecida em alguns pontos da parede, a 16 pontos de distância uns dos outros. Entre eles, ela é misturada.
2. Para montar uma parede, multiplique o padrão dela pela luz. Uma lâmpada que passa acrescenta um ponto brilhante.
3. Para desenhar uma parede, veja se já existe uma pronta com a mesma luz. Se existir, use-a. Se não, monte uma nova.
4. O teste acende e apaga uma lâmpada, e escurece a luz. Cada mudança custa uma parede nova, e cada repetição não custa nada.
```

Você deveria obter cinco construções, dois acertos e 1.280 bytes de texels de saída. Esse último número conta um patch de 1.024 bytes mais um patch de 256 bytes. Ele exclui os objetos do Python e as execuções de referência. O patch menor pega uma amostra sim e outra não, por simplicidade. Uma cadeia de mips de produção deveria filtrar a arte original.

## Encontre a regra de invalidação no renderer lançado

Leia [D_CacheSurface](https://raw.githubusercontent.com/id-Software/Quake/master/WinQuake/d_surf.c). Veja o que precisa ser verdade para a função devolver um patch guardado. Precisa haver um patch no slot pedido. Os ajustes da textura de origem e da luz ainda precisam bater. Uma luz dinâmica que toca a superfície agora, ou que ficou gravada no resultado guardado da última vez, impede a reutilização.

O exercício põe a coordenada da lâmpada na ==chave do cache==. O navegador também reúne todas as posições da lâmpada além do raio de um patch num único estado sem luz. Ele pode reutilizar uma lâmpada parada porque a cor depende só dessa coordenada e do padrão fixo. As verificações conservadoras de luz dinâmica do Quake evitam ter de codificar na chave cada luz móvel possível. Se você tirar a lâmpada da chave do exercício, a primeira comparação iluminada falha. Ignorar a volta à escuridão deixa um fantasma depois que a luz se afasta.

## Quando a reutilização perde

Imagine um patch de 1.024 texels visível por oito frames. Uma construção e sete acertos sombreiam 1.024 texels em vez de 8.192. Você ainda paga por desenhar cada pixel visível da tela. Se uma lâmpada muda o patch inteiro a cada frame, os dois caminhos sombreiam 8.192 texels, e o cache só acrescenta contabilidade.

Uma segunda falha é o ==thrashing==. Se o conjunto de trabalho excede o armazenamento disponível, revisitar uma parede pode despejar o próprio patch necessário a seguir. Registre os acertos, os bytes reconstruídos e o pico de armazenamento ao longo da mesma rota da câmera. Compare com reconstruir tudo com a verificação de referência desligada, para medir o tempo. Numa GPU moderna, amostrar a textura base e um lightmap separado pode custar menos do que guardar uma terceira imagem combinada.
