## Quando uma coluna a mais custa um bloco inteiro

Um ícone de inventário de 64 × 64 usa 16.384 bytes como RGBA8. A demo o codifica em 2.048 bytes. Mova a estrela em um único texel e o erro muda, embora a contagem de bytes continue fixa. O motivo é mais fácil de ver em um quadrado de dezesseis texels.

## Reconstrua um bloco de oito bytes

Um ==BC1== opaco guarda duas cores de 16 bits e dezesseis seletores de dois bits. Cada extremo usa cinco bits para o vermelho, seis para o verde e cinco para o azul. O decodificador expande os extremos e preenche mais duas cores, a um terço e a dois terços do caminho entre elas.

Imagine extremos vermelho e azul. As outras escolhas são roxo avermelhado e roxo azulado. Não há verde em lugar nenhum dessa reta. Um texel verde vivo no bloco precisa mudar de cor, ou o codificador tem de escolher outros extremos e piorar o vermelho e o azul. A demo escolhe o par mais distante como ponto de partida. Um codificador mais lento pode buscar uma reta que se ajuste a mais texels.

Este programa em Python 3 decodifica um bloco que você pode inspecionar à mão. Os quatro seletores se repetem em cada linha. Mude um bit de seletor e confira qual texel muda. O mesmo programa conta a memória ao longo da cadeia de mips.

```python
from struct import pack, unpack

def rgb565(word):
    r, g, b = word >> 11, (word >> 5) & 63, word & 31
    return ((r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2))

def opaque_block(data):
    a, b, bits = unpack("<HHI", data)
    if a <= b:
        raise ValueError("This example needs BC1 four-color mode")
    first, last = rgb565(a), rgb565(b)
    palette = [first, last]
    for t in (1, 2):
        palette.append(tuple(((3-t)*x + t*y + 1) // 3
                             for x, y in zip(first, last)))
    return [palette[(bits >> (2*i)) & 3] for i in range(16)]

def levels(w, h, side, size):
    while True:
        columns = (w + side - 1) // side
        rows = (h + side - 1) // side
        yield columns * rows * size
        if w == h == 1:
            return
        w, h = max(1, w // 2), max(1, h // 2)

block = pack("<HHI", 0xf800, 0x001f, 0xe4e4e4e4)
pixels = opaque_block(block)
print(pixels[:4])
assert pixels[:4] == [(255, 0, 0), (0, 0, 255), (170, 0, 85), (85, 0, 170)]
for width in (64, 65):
    for name, side, size in [("BC1", 4, 8), ("ASTC 6x6", 6, 16)]:
        chain = list(levels(width, 64, side, size))
        print(width, name, chain, sum(chain))
```
```plain
Descompacta 16 pixels de 8 bytes, como uma placa de vídeo faz.

1. Os primeiros 4 bytes guardam duas cores. Mais duas são misturadas a partir delas, a um terço e a dois terços do caminho. Isso dá uma paleta de quatro.
2. Os outros 4 bytes guardam dois bits para cada um dos 16 pixels. Eles dizem qual das quatro cores o pixel recebe.
3. O resto conta a memória de uma textura com todas as suas cópias menores, em dois formatos. No BC1, uma imagem com 65 pixels de largura precisa de uma coluna inteira a mais de blocos em comparação com uma de 64.
```

## Para onde vai o dinheiro

A cadeia BC1 de largura 64 tem **2.744 bytes**. Seus últimos três níveis, 4 × 4, 2 × 2 e 1 × 1, ocupam oito bytes cada. Na largura 65, cada uma das dezesseis linhas de blocos precisa de mais um bloco. Isso acrescenta 128 bytes, todos no nível de cima. A largura seguinte cai para 32 nos dois casos.

Um bloco de 6 × 6 do ==ASTC== já precisa de onze colunas para 64 texels. A décima primeira coluna tem espaço para os texels 60 a 65, então a largura 65 não custa nada a mais. O nível de cima de 64 × 64 ocupa 11 × 11 × 16 = 1.936 bytes. A taxa nominal de 128 / 36 bits por texel subestima a memória desta imagem em particular.

Esses totais contam só o conteúdo codificado. Alinhamento de linhas no upload, granularidade de alocação, metadados e layouts de mip específicos de cada plataforma podem mudar o número de memória em uma captura.

## Encontre a origem de uma borda ruim

1. Compare o mesmo mip, com o mesmo zoom, na forma bruta e na comprimida. Um halo que já está no mip bruto sugere filtragem ou padding de atlas.
2. Desloque a fonte em um texel, codifique de novo e desfaça o deslocamento na comparação. Se a mancha ruim se move junto com a borda do bloco, inspecione a paleta desse bloco.
3. Teste o formato cozido (cooked) do dispositivo-alvo. Um fallback para pixels sem compressão pode apagar uma economia do orçamento. Para normais de tangente, meça o erro angular depois de reconstruir e normalizar o vetor. Um pequeno erro de RGB ainda pode mover um reflexo brilhante.

O [guia de compressão de blocos do Direct3D](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-block-compression) cobre a ordem dos extremos do BC1 e o modo alternativo de três cores. A [visão geral do formato ASTC](https://github.com/ARM-software/astc-encoder/blob/main/Docs/FormatOverview.md) da Arm explica como partições e pesos de interpolação gastam um orçamento fixo de bloco.
