## Por que texturas piscam ao longe

Fique em cima de um piso xadrez e avance a câmera devagar. Sem mipmaps, a parte distante do piso vira um ruído que pisca.

O motivo está em quanta parte da textura um pixel da tela cobre. Um pixel da textura se chama ==texel==:

- Perto da câmera, 1 pixel da tela cobre menos de 1 texel.
- Lá no fundo do piso, 1 pixel da tela cobre 20×20 = 400 texels.
- Uma consulta comum (bilinear) lê só 4 desses 400. O pixel mostra o que esses 4 acontecem de ser, preto ou branco. Quando a câmera se mexe um pouco, eles caem no quadrado seguinte, e o pixel inteiro vira.

Para ficar estável, um pixel que cobre 400 texels precisa mostrar a média dos 400. Somá-los no shader levaria tempo demais. Então as médias são calculadas antecipadamente e guardadas em cópias menores da textura.

---

## Os níveis e o que custam

Cada cópia se chama ==nível de mip==. Ela tem metade da largura e metade da altura da anterior, até `1×1`:

```text
Nível 0: 1024 × 1024  (1.0000× pixels)
Nível 1:  512 ×  512  (0.2500× pixels)
Nível 2:  256 ×  256  (0.0625× pixels)
Nível 3:  128 ×  128  (0.0156× pixels)
...
Nível 10:   1 ×    1

Memória total = 1 + 1/4 + 1/16 + 1/64 + ... = 4/3  (+33.3% de memória)
```

Então as cópias precisam de um terço a mais de memória. Em geral elas também deixam o desenho mais rápido. Quando um objeto distante lê um nível de `64×64` em vez da textura inteira de `4096×4096`, os pixels vizinhos precisam de texels que ficam próximos na memória. A GPU os tem prontos no cache, uma memória pequena e rápida, e não precisa buscar megabytes de detalhe que ninguém consegue ver.

---

## Como a GPU escolhe o nível

As GPUs sempre rodam um fragment shader, o programa que colore um pixel, para quadrados de 2×2 pixels. Subtraindo as coordenadas de textura de dois vizinhos, elas descobrem o quanto a textura anda de um pixel para o seguinte. Num shader, essas diferenças se chamam `dFdx(uv)` e `dFdy(uv)`:

```glsl
// How hardware computes the mip LOD (simplified isotropic formula)
vec2 texSize = vec2(textureSize(uAlbedo, 0));
vec2 dx = dFdx(vUV) * texSize; // texels spanned across 1 horizontal screen pixel
vec2 dy = dFdy(vUV) * texSize; // texels spanned across 1 vertical screen pixel

float footprint = max(dot(dx, dx), dot(dy, dy));
float lod = 0.5 * log2(max(footprint, 1.0)); // log2(sqrt(footprint))
```
```plain
Como a placa de vídeo escolhe o tamanho de uma textura.

1. Veja quanto a textura anda deste pixel até o próximo, para o lado e para cima, contado em pontos da textura.
2. Pegue o maior dos dois. Um ponto por pixel significa o tamanho inteiro. Dois pontos significam metade do tamanho, quatro um quarto, e assim por diante.
```

O resultado `lod` quase nunca é um número inteiro. Há duas formas de usá-lo:

- Pegar o nível mais próximo, `round(lod)`. Onde o nível 2 passa para o nível 3, você vê uma linha dura atravessando o piso.
- Ler `floor(lod)` e `ceil(lod)` e misturar os dois por `fract(lod)`. Isso é a filtragem trilinear (`GL_LINEAR_MIPMAP_LINEAR`). A troca fica suave, e cada consulta lê 8 texels.

---

## Por que pisos ficam borrados, e a filtragem anisotrópica

Olhe ao longo de uma rua ou de um corredor, em ângulo baixo. A área do piso atrás de um pixel quadrado fica então longa e estreita:

```text
Área de um pixel sobre um piso visto a cerca de 7°:
  Extensão horizontal (dx):  2 texels de largura
  Extensão vertical   (dy): 16 texels de profundidade!

Trilinear usa max(dx, dy) = 16 -> escolhe Mip 4 (média de caixa 16×16) -> borrado na horizontal!
Anisotrópico 8× usa min(dx, dy) = 2 -> escolhe Mip 1 (2×2), depois faz 8 leituras ao longo do eixo maior de 16 texels!
```

A filtragem trilinear só consegue fazer média sobre um quadrado. Ela precisa usar o lado longo da área, então o piso fica borrado para os lados também. A ==filtragem anisotrópica== usa um nível mais nítido e o lê várias vezes ao longo da área.

| Modo de filtragem | Leituras por pixel | Cintilação ao longe | Piso visto em ângulo baixo |
| --- | --- | --- | --- |
| Sem mipmaps (bilinear) | 4 texels | Forte, e o cache não ajuda | Nítido, mas com ruído |
| Trilinear | 8 texels | Nenhuma | Borrado |
| Anisotrópico 4×–16× | Até 4–16 amostras de 8 texels, só onde a área é longa | Nenhuma | Nítido até o fundo |

As amostras extras só são tiradas quando `max(dx, dy) / min(dx, dy) > 1`, então uma parede plana de frente para a câmera não custa nada extra. Um piso custa mais. Compare `8×` com `16×` numa vista que é quase toda piso.

---

## Falhas comuns

- Fazer média de valores sRGB. As imagens guardam o brilho numa curva chamada sRGB. A média de preto (`0.0`) e branco (`1.0`) nessa curva é `0.5`, e a tela mostra isso com `0.5^2.2 = 21.8%` da luz do branco, quando deveriam ser `50%`. Folhas, tijolos e metal ficam mais escuros com a distância. Converta de sRGB para luz linear, reduza a imagem e depois converta de volta.
- Saliências que ficam lisas ao longe. Um normal map guarda a direção de cada saliência. Em média, essas direções apontam quase reto para fora, `(0, 0, 1)`, então uma superfície rugosa de longe brilha como plástico ou começa a faiscar. Compense as saliências perdidas com mais rugosidade nos níveis menores. Dois métodos conhecidos são Toksvig e LEAN mapping.
- Vizinhos que se misturam num atlas de texturas. A partir do nível 2 mais ou menos, as figuras da folha invadem umas às outras. Deixe uma faixa da cor da borda em volta de cada uma, ou use um `Texture2DArray`, em que cada imagem tem os seus próprios níveis de mip.
- Folhas que somem. Uma folha é recortada onde o alfa passa de `0.5`. Fazer média de folhas finas puxa o alfa para baixo desse valor, e as árvores ficam carecas a 30 metros. Ajuste o alfa de cada nível até que a mesma fração de texels passe no teste que no nível 0.
- Chamar `texture()` dentro de um `if` que muda de pixel para pixel. `dFdx` e `dFdy` precisam dos quatro pixels do quadrado 2×2. Quando alguns deles pulam o branch, a GPU escolhe um nível errado, e você vê contornos coloridos de 1 pixel. Calcule as derivadas antes do branch e passe-as para `textureGrad()`.
