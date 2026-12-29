## O acordo: um sample agora, dezesseis samples ao longo do tempo

Um frame em 1440p tem 3,7 milhões de pixels. Fazer um anti-aliasing decente de uma borda de triângulo exige muitos samples por pixel, e o supersampling 8x significaria sombrear 29,5 milhões de samples a cada 16,7 ms. Para reduzir esse custo, muitos jogos espalham os samples no tempo: cada frame sombreia ==um sample por pixel== em uma posição levemente diferente dentro do pixel, e uma imagem de histórico guarda os anteriores.

A ideia só funciona se você conseguir responder a uma pergunta para cada pixel: *onde esta superfície estava no frame anterior?* Isso é ==reprojeção==, e a resposta é um ==vetor de movimento== por pixel. Tudo nesta deep dive, e todo efeito temporal construído sobre ele (TAA, TSR, FSR, DLSS, denoisers temporais, névoa volumétrica, SSR), depende dessa resposta e de saber quando os dados antigos estão mentindo.

---

## Passo 1: aplique jitter na câmera com um offset de sub-pixel

Se a câmera nunca se move, cada frame amostra o mesmo ponto em cada pixel, e o histórico não acrescenta nada. Por isso, a cada frame você desloca a projeção por um offset de sub-pixel diferente. Uma ==sequência Halton (2,3)== dá offsets que cobrem o pixel de forma uniforme, sem aglomerar, e 8 ou 16 deles é a escolha comum (Karis 2014; o código de INSIDE usa o mesmo padrão).

```js
// Inverso radical de Halton: índice i na base b, em [0, 1)
function halton(i, b) {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); }
  return r;
}
// offset em pixels, centrado em 0: 16 fases
function jitter(frame, phases = 16) {
  const i = (frame % phases) + 1;            // pula o índice 0, que é (0, 0)
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}
// aplica na matriz de projeção (coluna-maior, o clip space cobre 2 unidades na tela)
function jitteredProjection(proj, frame, width, height) {
  const [jx, jy] = jitter(frame);
  const p = proj.slice();
  // Soma o offset vezes clip.w antes da divisão. Origem do UV no canto inferior esquerdo.
  for (let col = 0; col < 16; col += 4) {
    p[col]     += (2 * jx / width)  * proj[col + 3];
    p[col + 1] += (2 * jy / height) * proj[col + 3];
  }
  return p;
}
```
```plain
Move a câmera menos de um pixel a cada frame, para que cada pixel olhe para um ponto levemente diferente. Depois de 16 frames, o pixel terá olhado para 16 pontos.

1. Pegue o próximo de 16 pontos. Eles são espalhados de forma uniforme, sem aglomerados nem vãos.
2. Desloque-os para que fiquem em torno do centro do pixel.
3. Some essa distância à câmera de um jeito que coisas perto e longe se movam a mesma quantidade na tela.
```

Mantenha também as matrizes ==sem jitter==. Os vetores de movimento precisam descrever como a *superfície* se moveu, não como o jitter se moveu, senão uma cena perfeitamente parada mostra movimento e o histórico oscila meio pixel.

Upscalers amarram o número de fases ao fator de escala: o guia do FSR 2 pede cerca de 8 × (largura de exibição / largura de renderização)² fases, então um upscale de 2x usa 32.

---

## Passo 2: vetores de movimento

Para cada pixel você precisa de `uv_now - uv_last_frame`. Há duas fontes:

- **Movimento da câmera** para geometria estática: reconstrua a posição no mundo a partir da profundidade com a inversa da matriz com jitter, projete-a uma vez com a matriz sem jitter deste frame e outra com a do frame anterior, e subtraia as duas posições na tela. Um passe de tela cheia.
- **Movimento do objeto** para tudo o que se move sozinho: o vertex shader gera tanto a posição atual quanto a do frame anterior (matriz de modelo do frame anterior, matrizes de osso do frame anterior para malhas com skinning, tempo do frame anterior para animação de vértice), e o pixel shader escreve a diferença em um alvo RG16F.

```glsl
// vertex shader: vetores de movimento do objeto
uniform mat4 viewProj, prevViewProj;      // ambas SEM jitter
uniform mat4 model, prevModel;
out vec4 clipNow, clipPrev;
void main() {
  vec4 p = vec4(position, 1.0);
  clipNow  = viewProj * model * p;
  clipPrev = prevViewProj * prevModel * vec4(prevPosition, 1.0); // prevPosition = posição com skinning do frame anterior
  gl_Position = jitteredViewProj * model * p;
}
// fragment shader
in vec4 clipNow, clipPrev; out vec2 velocity;
void main() {
  velocity = (clipNow.xy / clipNow.w - clipPrev.xy / clipPrev.w) * 0.5; // em unidades de UV
}
```
```plain
Calcula quanto cada superfície se moveu na tela desde o frame anterior.

1. Calcule onde um ponto está na tela agora, e onde estava no frame anterior. O movimento da câmera conta, e também o do objeto e o da pose do personagem.
2. O pequeno deslocamento da câmera fica de fora aqui. Com ele, coisas paradas pareceriam se mover. Ele serve só para desenhar.
3. A diferença entre os dois lugares é o movimento.
```

Qualquer objeto que pule este passe (uma malha com skinning que escreve a mesma pose duas vezes, um shader que rola UVs, uma partícula) pode manter só o movimento da câmera. Com uma câmera fixa, isso significa ler o mesmo lugar da tela, que pode ter guardado outra superfície: é o clássico ==ghost trail== (rastro fantasma).

---

## Passo 3: a resolução

O passe de resolução lê o frame atual, encontra o pixel do histórico, decide o quanto confiar nele, e mistura:

```glsl
// Profundidade convencional (perto de 0), samplers clamp-to-edge, um único mip.
// Marque o histórico como inválido no primeiro frame e nos cortes. Forneça uma máscara de rejeição
// para superfícies recém-reveladas e projeções anteriores inválidas.
uniform bool historyValid;
uniform sampler2D current, history, velocityTex, depthTex, rejectTex;
uniform vec2 texel;            // 1 / resolução
uniform float alpha;           // peso do frame novo, ex.: 0.1
in vec2 uv; out vec4 outColor;

vec3 toYCoCg(vec3 c) { return vec3( c.r/4. + c.g/2. + c.b/4.,  c.r/2. - c.b/2.,  -c.r/4. + c.g/2. - c.b/4.); }
vec3 toRGB(vec3 c)   { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

void main() {
  // 1. dilatação de velocidade: usa o movimento da superfície mais próxima no 3x3, para que as bordas se movam com o objeto
  vec2 best = vec2(0); float bestZ = texture(depthTex, uv).r;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y) * texel; float z = texture(depthTex, uv + o).r;
    if (z < bestZ) { bestZ = z; best = o; }
  }
  vec2 vel = texture(velocityTex, uv + best).xy;
  vec2 prevUV = uv - vel;

  // 2. estatísticas de vizinhança do frame atual, em YCoCg
  vec3 m1 = vec3(0), m2 = vec3(0), cur = toYCoCg(texture(current, uv).rgb);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = toYCoCg(texture(current, uv + vec2(x, y) * texel).rgb);
    m1 += c; m2 += c * c;
  }
  vec3 mu = m1 / 9.0, sigma = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
  vec3 lo = mu - 1.0 * sigma, hi = mu + 1.0 * sigma;     // caixa de variance clipping, gamma = 1

  if (!historyValid || texture(rejectTex, uv).r > 0.5 ||
      any(lessThan(prevUV, vec2(0))) || any(greaterThanEqual(prevUV, vec2(1)))) {
    outColor = vec4(toRGB(cur), 1.0);
    return;
  }

  // 3. retifica o histórico: recorta em direção ao centro da caixa (não um clamp simples, que desloca o matiz)
  vec3 hist = toYCoCg(textureLod(history, prevUV, 0.0).rgb);
  vec3 c = 0.5 * (hi + lo), e = 0.5 * (hi - lo) + 1e-4, v = hist - c;
  vec3 a = abs(v / e); float k = max(a.x, max(a.y, a.z));
  if (k > 1.0) hist = c + v / k;

  outColor = vec4(toRGB(mix(hist, cur, alpha)), 1.0);
}
```
```plain
Mistura o frame novo com o resultado dos frames anteriores.

1. Entre os 3 × 3 pixels em volta deste, encontre a superfície mais próxima e use o movimento dela. Assim, as bordas se movem junto com o objeto.
2. Siga o movimento de volta até onde o ponto estava. Use só a cor nova se este lugar está fora da tela, se estava escondido até agora, ou depois de um corte.
3. Veja quais cores os 3 × 3 pixels têm agora. Se a cor antiga não cabe entre elas, puxe-a em direção ao meio delas até caber. Isso remove os fantasmas.
4. Misture uma pequena parte da cor nova na antiga, por exemplo um décimo.
```

Três escolhas nesse código carregam a maior parte da qualidade:

- **Dilatação de velocidade** (profundidade mais próxima no 3x3) faz a borda suavizada de um objeto em movimento, que é metade fundo, seguir o objeto em vez do fundo.
- **YCoCg** separa o brilho da cor, então a caixa de recorte fica justa em torno da faixa de luminância e estreita nos canais que quase não variam.
- **Variance clipping** (Salvi 2016) monta a caixa a partir da média e do desvio padrão do 3x3, em vez do mínimo e do máximo. Um único pixel claro atípico tem menos influência do que teria no máximo, então os fantasmas são rejeitados com mais força.

---

## Os números por trás da mistura

A mistura `mix(history, current, alpha)` é uma média móvel exponencial. Com `alpha = 0.1`, o peso de um frame depois de mais `n` frames é `0.1 × 0.9^n`:

| Frames atrás | Peso desse frame | Peso total de tudo o que é mais antigo |
| --- | --- | --- |
| 0 | 0.100 | 0.900 |
| 4 | 0.066 | 0.590 |
| 10 | 0.035 | 0.314 |
| 22 | 0.010 | 0.089 |

Para amostras independentes, com a mesma variância e sem recorte, a mistura tem uma ==contagem efetiva de amostras== de cerca de `(2 − alpha) / alpha ≈ 19` amostras. Fases de jitter repetidas e frames correlacionados podem reduzir esse ganho. É também por isso que um fantasma some em cerca de 20 frames, um terço de segundo a 60 fps, quando a rejeição falha. Subir o alpha para `0.2` reduz o sinal antigo mais depressa e baixa a contagem efetiva para nove: mais cintilação. A maioria dos motores mantém de 90 a 95 por cento de histórico e varia o alpha por pixel (maior onde o histórico foi recortado com força ou o pixel acabou de aparecer).

---

## Modos de falha, e qual botão cada um gira

| O que você vê | Causa | Correção |
| --- | --- | --- |
| Rastro atrás de um braço que acena com a câmera parada | A malha com skinning escreve velocidade zero (mesma pose para o anterior e o atual) | Guarde as matrizes de osso do frame anterior e gere `prevPosition` |
| A imagem inteira oscila meio pixel | O jitter ficou dentro dos vetores de movimento | Monte a velocidade a partir de matrizes sem jitter |
| Partículas e fumaça borram | Efeitos transparentes não escrevem velocidade e são recortados de forma errada | Desenhe-os depois do TAA, ou dê ao upscaler uma máscara reativa |
| As bordas de um carro em movimento deixam fantasmas no fundo | Sem dilatação de velocidade | Velocidade 3x3 com a profundidade mais próxima |
| Fios finos e cercas cintilam ou somem | Caixa apertada demais: o detalhe de sub-pixel fica fora da faixa de vizinhança na maioria dos frames | Caixa mais larga (gamma 1.25), ou ponderação de luminância antiflicker (Karis 2014) |
| Imagem suave mesmo parada | A leitura bilinear do histórico borra todo frame | Leitura do histórico com Catmull-Rom (5 taps) mais um leve sharpen; mip bias negativo `log2(renderWidth / displayWidth)` ao fazer upscale |
| Borrão depois de um corte de câmera | Histórico que parece válido mas não tem relação | Zere o histórico nos cortes (`alpha = 1` por um frame) |
| Textura rolando ou água animada por UV deixa fantasmas | O movimento está no material, não na geometria | Converta o movimento da textura em movimento de tela, ou marque os pixels como reativos |

---

## Quando o laço é a ferramenta errada

A acumulação temporal supõe que a imagem muda devagar em relação à taxa de frames. Conteúdo rápido e imprevisível, como faíscas, flashes de disparo, riscos de chuva e UI, deve ser desenhado depois da resolução. Jogos de pixel art e 2D chapados ganham pouco e pagam com suavidade excessiva; FXAA ou SMAA, ou simplesmente renderizar na resolução nativa, é a escolha melhor ali. Um rastro que dura o mesmo número de frames persiste o dobro do tempo a 30 fps do que a 60 fps.

---

## Fontes

- Brian Karis, *High Quality Temporal Supersampling*, SIGGRAPH 2014 Advances in Real-Time Rendering: https://advances.realtimerendering.com/s2014/epic/TemporalAA.pptx
- Marco Salvi, *An Excursion in Temporal Supersampling*, GDC 2016: https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf
- Lasse Jon Fuglsang Pedersen, *Temporal Reprojection Anti-Aliasing in INSIDE*, GDC 2016, e o código: https://github.com/playdeadgames/temporal
- Lei Yang, Shiqiu Liu, Marco Salvi, *A Survey of Temporal Antialiasing Techniques*, Eurographics 2020 STAR, doi:10.1111/cgf.14018
- AMD, *FidelityFX Super Resolution 2 technique guide* (número de fases de jitter, máscara reativa, mip bias): https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-temporal/
- Emilio Lopez, *Temporal AA and the Quest for the Holy Trail*, 2022: https://www.elopezr.com/temporal-aa-and-the-quest-for-the-holy-trail/
