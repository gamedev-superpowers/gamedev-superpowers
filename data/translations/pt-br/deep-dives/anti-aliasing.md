## Por que as bordas rasterizadas tremem e cintilam

A borda de um triângulo é um degrau duro de uma cor para a seguinte, e uma amostra por pixel não consegue acompanhá-la. Qualquer padrão mais fino que `0,5 ciclos/pixel`, ou seja, com menos de dois pixels por repetição, volta como um padrão mais grosso que não existe na cena. A teoria do sinal chama esse limite de frequência de Nyquist.

Você vê isso como escadinhas ao longo dos contornos, como fios de energia finos que somem, e como pontinhos brilhantes que piscam em bordas brilhantes. Tudo isso muda sempre que a câmera se move uma fração de pixel.

A cura direta é o ==supersampling==. O `4× SSAA` sombreia quatro vezes mais pixels. Isso custa quatro vezes o trabalho do shader, as leituras de textura e a memória, então um frame limitado pelo trabalho de pixel pode levar até quatro vezes mais tempo. Os jogos escolhem entre três métodos mais baratos, e cada um abre mão de algo diferente: MSAA, FXAA e TAA.

---

## MSAA: muitos testes de cobertura, uma cor

O multisample anti-aliasing (MSAA) se apoia numa observação. As bordas dos triângulos são degraus duros, enquanto a luz dentro de um triângulo costuma mudar devagar. Então o hardware testa as bordas muitas vezes e calcula a luz uma vez só.

- O rasterizador testa `4×` ou `8×` posições em cada pixel. Elas ficam numa grade levemente girada, para que uma borda quase horizontal ou quase vertical ainda cruze várias delas. Profundidade e stencil são guardados para cada uma dessas amostras.
- O fragment shader roda uma vez por pixel para cada triângulo que cobre parte dele. Ele roda no centro do pixel, ou no meio das amostras cobertas (o centroide), para que as coordenadas de textura fiquem dentro do triângulo. Sua cor é copiada para cada amostra que o triângulo cobre.
- No fim da passada, o hardware faz a média das `N` amostras de um pixel e obtém uma só cor. Isso se chama resolve.

### Por que o MSAA custa tanto num renderizador deferred

Um renderizador forward ilumina cada objeto à medida que o desenha. Nele, o `4× MSAA` adiciona um target de cor `4×` e um buffer de profundidade `4×`, cerca de 66 MB em 1080p com 4 bytes de cor, ou cerca de 100 MB com `RGBA16F`. O custo do sombreamento continua perto de `1×`.

Um renderizador deferred guarda primeiro a superfície de cada pixel num conjunto de texturas, o ==G-buffer==, e calcula a luz depois. Com MSAA, o G-buffer inteiro também precisa ser guardado em `4×`:

| Render target (1920×1080, G-buffer de 16 B/px + 4 B de profundidade) | `1×` (sem MSAA) | `4× MSAA` | `4× MSAA` em 4K (3840×2160) |
| --- | --- | --- | --- |
| Memória do G-buffer e da profundidade | `41,5 MB` | `165,9 MB` | `663,6 MB` |
| Lido pela passada de iluminação por frame | `41,5 MB` | `165,9 MB` | `663,6 MB` |
| Execuções do shader de iluminação | `2,07 M` | `2,07 M` dentro dos triângulos, `4×` nos pixels de borda | `8,29 M` dentro dos triângulos, `4×` nos pixels de borda |

A luz é calculada numa só passada sobre a tela, então essa passada também precisa ordenar os pixels. Num pixel simples, as 4 amostras vêm do mesmo triângulo, e ele é iluminado uma vez. Um pixel na borda é iluminado 4 vezes.

Mesmo assim, o MSAA não faz nada contra a cintilação que vem do próprio shader. Folhas com cutout, reflexos finos em normal maps e pontinhos brilhantes continuam tremendo, porque o shader ainda roda só uma vez por pixel para cada triângulo.

---

## FXAA: encontrando bordas na imagem já pronta

O fast approximate anti-aliasing (FXAA) foi escrito por Timothy Lottes na NVIDIA. É uma passada sobre a imagem pronta, depois do tone mapping. Não precisa de memória extra de G-buffer e funciona igual em renderizadores forward e deferred. Segundo a NVIDIA, um frame de 1920×1200 levou menos de 1 ms numa GTX 480.

O FXAA não sabe onde estão os triângulos. Ele encontra as bordas pelo brilho dos pixels, o seu luma: `luma = dot(rgb, vec3(0.299, 0.587, 0.114))`, calculado a partir da cor sRGB e muitas vezes guardado no canal alfa da imagem.

1. Pule o que é liso. Leia o pixel `M` e seus 4 vizinhos `N, S, E, W`, e calcule `range = lumaMax - lumaMin`. Se `range < max(0,0312, lumaMax * 0,125)`, não há borda para ver aqui, e o shader para depois de cinco leituras.
2. Descubra a direção da borda. Leia os 4 cantos `NW, NE, SW, SE` e compare o quanto o brilho muda de forma brusca entre as linhas e entre as colunas. Isso diz se a borda é horizontal ou vertical, e de que lado do pixel (`+step` ou `-step`) o contraste é mais forte.
3. Encontre as pontas da borda. Ande ao longo dela nas duas direções (`pos` e `neg`), até 8–12 passos, até que o brilho difira em mais de `0,25 * gradient`. As duas pontas dão o comprimento desse degrau da escada.
4. Desloque o pixel. Calcule `pixelOffset = 0,5 - min(distNeg, distPos) / (distNeg + distPos)` e leia a imagem mais uma vez, deslocada através da borda por essa quantia. O filtro de textura mistura os dois lados.

```glsl
// Passada central do FXAA 3.11: orientação da borda + busca dos extremos (GLSL 450)
layout(binding = 0) uniform sampler2D uColorLuma; // rgb = cor sRGB, a = luma perceptual
layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

void main() {
    vec2 invRes = 1.0 / vec2(textureSize(uColorLuma, 0));
    vec4 cM = texture(uColorLuma, vUV);
    float lM = cM.a;
    float lN = textureOffset(uColorLuma, vUV, ivec2( 0,  1)).a;
    float lS = textureOffset(uColorLuma, vUV, ivec2( 0, -1)).a;
    float lE = textureOffset(uColorLuma, vUV, ivec2( 1,  0)).a;
    float lW = textureOffset(uColorLuma, vUV, ivec2(-1,  0)).a;

    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float range = lMax - lMin;

    // 1. Saída antecipada por contraste: pule os pixels lisos do interior.
    if (range < max(0.0312, lMax * 0.125)) {
        outColor = vec4(cM.rgb, 1.0);
        return;
    }

    float lNW = textureOffset(uColorLuma, vUV, ivec2(-1,  1)).a;
    float lNE = textureOffset(uColorLuma, vUV, ivec2( 1,  1)).a;
    float lSW = textureOffset(uColorLuma, vUV, ivec2(-1, -1)).a;
    float lSE = textureOffset(uColorLuma, vUV, ivec2( 1, -1)).a;

    // 2. Decide se a borda é horizontal ou vertical.
    float edgeH = abs(lNW - 2.0 * lN + lNE) + 2.0 * abs(lW - 2.0 * lM + lE) + abs(lSW - 2.0 * lS + lSE);
    float edgeV = abs(lNW - 2.0 * lW + lSW) + 2.0 * abs(lN - 2.0 * lM + lS) + abs(lNE - 2.0 * lE + lSE);
    bool isHorizontal = (edgeH >= edgeV);

    float lNeg = isHorizontal ? lS : lW;
    float lPos = isHorizontal ? lN : lE;
    float gradNeg = abs(lNeg - lM);
    float gradPos = abs(lPos - lM);
    bool steepNeg = (gradNeg >= gradPos);

    float stepLen = isHorizontal ? invRes.y : invRes.x;
    if (steepNeg) stepLen = -stepLen;

    float lEdgeAvg = 0.5 * (lM + (steepNeg ? lNeg : lPos));
    float gradScaled = 0.25 * max(gradNeg, gradPos);

    // Anda meio pixel até a fronteira da borda e então busca ao longo da tangente.
    vec2 edgeUV = vUV;
    vec2 tangent = isHorizontal ? vec2(invRes.x, 0.0) : vec2(0.0, invRes.y);
    if (isHorizontal) edgeUV.y += stepLen * 0.5;
    else              edgeUV.x += stepLen * 0.5;

    vec2 uvNeg = edgeUV - tangent;
    vec2 uvPos = edgeUV + tangent;
    float endNeg = 0.0, endPos = 0.0;
    bool doneNeg = false, donePos = false;

    for (int i = 0; i < 8; ++i) {
        if (!doneNeg) endNeg = texture(uColorLuma, uvNeg).a - lEdgeAvg;
        if (!donePos) endPos = texture(uColorLuma, uvPos).a - lEdgeAvg;
        doneNeg = doneNeg || (abs(endNeg) >= gradScaled);
        donePos = donePos || (abs(endPos) >= gradScaled);
        if (doneNeg && donePos) break;
        if (!doneNeg) uvNeg -= tangent;
        if (!donePos) uvPos += tangent;
    }

    float distNeg = isHorizontal ? (vUV.x - uvNeg.x) : (vUV.y - uvNeg.y);
    float distPos = isHorizontal ? (uvPos.x - vUV.x) : (uvPos.y - vUV.y);
    bool closerNeg = (distNeg < distPos);
    bool goodSpan = ((closerNeg ? endNeg : endPos) < 0.0) != ((lM - lEdgeAvg) < 0.0);

    float edgeOffset = goodSpan ? (0.5 - min(distNeg, distPos) / (distNeg + distPos)) : 0.0;

    // Combina com uma mistura sutil para o aliasing de subpixel.
    float lAvg = (2.0 * (lN + lS + lE + lW) + (lNW + lNE + lSW + lSE)) / 12.0;
    float subpix = clamp(abs(lAvg - lM) / range, 0.0, 1.0);
    subpix = smoothstep(0.0, 1.0, subpix);
    float finalOffset = max(edgeOffset, subpix * subpix * 0.75);

    vec2 finalUV = vUV;
    if (isHorizontal) finalUV.y += finalOffset * stepLen;
    else              finalUV.x += finalOffset * stepLen;

    outColor = vec4(texture(uColorLuma, finalUV).rgb, 1.0);
}
```
```plain
Suaviza as bordas serrilhadas de uma imagem pronta. Ele não sabe nada da cena e guia-se só pelo brilho. Roda uma vez para cada pixel.

1. Compare o pixel com os seus quatro vizinhos. Se eles têm quase o mesmo brilho, não há borda aqui, então deixe o pixel como está.
2. Descubra se a borda corre de lado a lado ou de cima a baixo, e de que lado do pixel ela fica.
3. Uma borda inclinada parece uma escada. Ande ao longo dela nas duas direções, até 8 passos, para achar onde essa escadinha começa e termina.
4. Perto do fim de um degrau, misture mais do vizinho, e no meio não misture nada. Os degraus viram uma rampa. Pontos isolados e linhas finas ganham um pouco de suavização extra.
```

O FXAA só consegue trabalhar com o que está na imagem. Se um fio fino não pegou o centro de um pixel, não sobra nada para suavizar. Ele também borra texturas finas, e não consegue impedir a cintilação de um frame para o outro.

---

## TAA: espalhando as amostras por vários frames

O ==anti-aliasing temporal== (TAA) junta suas amostras de `8×` ou `16×` ao longo de vários frames. Ele acalma as bordas dos triângulos, das folhas com cutout e dos reflexos cintilantes, e o G-buffer continua em `1×`. Precisa de dois buffers a mais. O histórico é a imagem misturada dos frames anteriores, e o vetor de velocidade diz quanto cada pixel se moveu desde o último frame. Com uma cor de histórico de 4 bytes e um buffer de velocidade `RG16F`, são cerca de `17 MB` em 1080p, ou `25 MB` com histórico `RGBA16F`.

Uma passada de TAA num jogo pronto costuma ter cinco etapas:

```text
Frame N (projeção com jitter)
   │
   ├──► Render G-buffer + Iluminação + Vetores de movimento (currNDC - prevNDC sem jitter)
   │
   └──► Passada de resolve do TAA:
          1. Dilatação de velocidade 3×3 pelo ponto mais próximo (mantém as silhuetas nítidas)
          2. Reprojeta prevUV = currUV - velocity
          3. Busca do histórico com Catmull-Rom de 5 taps (evita acúmulo de desfoque bilinear)
          4. Clipe de variância YCoCg 3×3 (prende o histórico antigo ou ocluído -> elimina o ghosting)
          5. Mistura com tone mapping (Karis): lerp(historyClipped, current, alpha ≈ 0,05..0,10)
```

### 1. Mova a câmera menos de um pixel

Cada frame desloca a matriz de projeção por um offset em `[-0,5, +0,5]` pixels. Os offsets vêm da sequência de Halton(2, 3), que se repete a cada 8 ou 16 frames. Seus pontos se espalham de forma uniforme pelo pixel, enquanto pontos aleatórios deixariam grupos e vãos:

```cpp
float halton(uint32_t index, uint32_t base) {
    float f = 1.0f;
    float r = 0.0f;
    while (index > 0) {
        f /= static_cast<float>(base);
        r += f * static_cast<float>(index % base);
        index /= base;
    }
    return r;
}

// Aplique à matriz de projeção por colunas P (índices 8, 9 = coluna 2, linhas 0..1):
void applyTAAJitter(float P[16], uint32_t frameIdx, uint32_t width, uint32_t height,
                    float& outJitterX, float& outJitterY) {
    uint32_t sampleIdx = (frameIdx % 16) + 1; // começa em 1 para que a amostra 0 não seja (0, 0)
    float jx = halton(sampleIdx, 2) - 0.5f;   // [-0,5, +0,5] pixels
    float jy = halton(sampleIdx, 3) - 0.5f;
    outJitterX = jx * (2.0f / static_cast<float>(width));   // offset em NDC
    outJitterY = jy * (2.0f / static_cast<float>(height));
    P[8] += outJitterX;
    P[9] += outJitterY;
}
```
```plain
Desloca a câmera menos de um pixel em cada frame. Em 16 frames, cada pixel olha para 16 lugares levemente diferentes, e o próximo passo faz a média deles.

1. Pegue o próximo de 16 pontos da sequência de Halton. Ela espalha os pontos de forma uniforme, onde os aleatórios deixariam grupos e vãos.
2. Mova os pontos para que fiquem em volta do meio do pixel, no máximo meio pixel para cada lado.
3. Converta essa distância para as unidades da câmera e some-a à projeção.
```

Dê também às texturas um mip bias negativo enquanto o G-buffer é desenhado, de `-0,5` a `-1,0`, ou `-log2(upscaleFactor)` com um upscaler. As texturas são então lidas um pouco nítidas demais, e a média de vários frames sai certa. Sem o bias, a imagem fica borrada.

### 2. Descubra onde cada pixel estava no frame anterior

Para cada pixel, calcule quanto ele se moveu na tela (`vel = currNDC.xy - prevNDC.xy`, convertido para espaço UV). Use as posições sem o jitter. Uma malha que se move ou se dobra precisa das duas poses, então seus vértices passam por `currBoneMat` e por `prevBoneMat`.

Contornos em movimento pedem cuidado extra. O objeto se move depressa, e o pixel de fundo ao lado da borda suavizada não se move. Se esse pixel usar a própria velocidade, ele arrasta o fundo antigo para a borda em movimento e deixa um halo borrado. Então olhe os 3×3 pixels em volta dele, ache o mais próximo da câmera (a maior profundidade com Reverse-Z) e use a velocidade dele.

### 3. Rejeite as cores antigas que não servem mais

Quando um personagem se move e revela uma parede, o histórico ainda guarda a cor do personagem ali. Uma mistura de `90% histórico + 10% atual` então arrasta um fantasma escuro atrás de cada objeto em movimento, por cerca de 20 frames.

A primeira resposta foi limitar o histórico à faixa de vermelho, verde e azul encontrada nos 3×3 pixels em volta dele. Essa caixa costuma ser grande demais. As cores reais ficam ao longo de uma diagonal dentro dela, os cantos ficam vazios, e os fantasmas passam. O clipe de variância (Marco Salvi, GDC 2016) faz uma caixa mais justa. Ele converte os 3×3 pixels para `YCoCg`, que separa brilho de cor, e calcula a média `mu` e o desvio padrão `sigma`. A caixa é `[mu - gamma * sigma, mu + gamma * sigma]`, com `gamma` entre `1,0` e `1,25`. Uma cor do histórico fora dela é puxada em direção a `mu` até encostar na caixa.

```glsl
// Shader de resolve do TAA de produção (GLSL 450, profundidade Reverse-Z, entrada HDR linear)
layout(binding = 0) uniform sampler2D uCurrentColor;
layout(binding = 1) uniform sampler2D uHistoryColor;
layout(binding = 2) uniform sampler2D uVelocity; // delta de UV: currUV - prevUV
layout(binding = 3) uniform sampler2D uDepth;    // Reverse-Z: 1 = perto, 0 = longe

layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

vec3 rgbToYCoCg(vec3 c) {
    return vec3(
         0.25 * c.r + 0.5 * c.g + 0.25 * c.b,
         0.5  * c.r             - 0.5  * c.b,
        -0.25 * c.r + 0.5 * c.g - 0.25 * c.b
    );
}

vec3 yCoCgToRgb(vec3 y) {
    float tmp = y.x - y.z;
    return max(vec3(tmp + y.y, y.x + y.z, tmp - y.y), vec3(0.0));
}

// Curva de tom reversível no canal mais brilhante, para que os fireflies especulares não dominem.
vec3 tonemap(vec3 c)    { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 invTonemap(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }

// Filtro Catmull-Rom otimizado de 5 taps (evita o acúmulo de desfoque bilinear no histórico).
vec3 sampleHistoryCatmullRom(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 pos = uv * texSize;
    vec2 center = floor(pos - 0.5) + 0.5;
    vec2 f = pos - center;
    vec2 f2 = f * f;
    vec2 f3 = f2 * f;

    vec2 w0 = f2 - 0.5 * (f3 + f);
    vec2 w1 = 1.5 * f3 - 2.5 * f2 + 1.0;
    vec2 w3 = 0.5 * (f3 - f2);
    vec2 w2 = 1.0 - w0 - w1 - w3;

    vec2 w12 = w1 + w2;
    vec2 tc0  = (center - 1.0) / texSize;
    vec2 tc12 = (center + w2 / w12) / texSize;
    vec2 tc3  = (center + 2.0) / texSize;

    vec3 sum = vec3(0.0);
    sum += texture(tex, vec2(tc12.x, tc0.y )).rgb * (w12.x * w0.y );
    sum += texture(tex, vec2(tc0.x,  tc12.y)).rgb * (w0.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc12.y)).rgb * (w12.x * w12.y);
    sum += texture(tex, vec2(tc3.x,  tc12.y)).rgb * (w3.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc3.y )).rgb * (w12.x * w3.y );
    float weightSum = (w12.x * w0.y) + (w0.x * w12.y) + (w12.x * w12.y)
                    + (w3.x * w12.y) + (w12.x * w3.y);
    return max(sum / weightSum, vec3(0.0));
}

// Recorta o histórico em direção ao centro da caixa, em vez de prendê-lo aos cantos.
vec3 clipAABB(vec3 boxMin, vec3 boxMax, vec3 center, vec3 history) {
    vec3 dir = history - center;
    vec3 halfExt = max(0.5 * (boxMax - boxMin), vec3(1e-5));
    vec3 unit = abs(dir / halfExt);
    float maxComp = max(unit.x, max(unit.y, unit.z));
    return (maxComp > 1.0) ? (center + dir / maxComp) : history;
}

void main() {
    vec2 texSize = vec2(textureSize(uCurrentColor, 0));
    vec2 invSize = 1.0 / texSize;

    // 1. Dilatação de velocidade 3x3 pelo ponto mais próximo + primeiro e segundo momentos em YCoCg.
    float bestDepth = -1.0; // Reverse-Z: a maior profundidade é a mais próxima
    ivec2 bestOffset = ivec2(0);
    vec3 m1 = vec3(0.0);
    vec3 m2 = vec3(0.0);
    vec3 currCenter = vec3(0.0);

    for (int y = -1; y <= 1; ++y) {
        for (int x = -1; x <= 1; ++x) {
            vec2 sampleUV = vUV + vec2(x, y) * invSize;
            float d = texture(uDepth, sampleUV).r;
            if (d > bestDepth) {
                bestDepth = d;
                bestOffset = ivec2(x, y);
            }
            vec3 c = tonemap(texture(uCurrentColor, sampleUV).rgb);
            vec3 ycocg = rgbToYCoCg(c);
            m1 += ycocg;
            m2 += ycocg * ycocg;
            if (x == 0 && y == 0) currCenter = c;
        }
    }

    vec2 velocity = texture(uVelocity, vUV + vec2(bestOffset) * invSize).rg;
    vec2 prevUV = vUV - velocity;

    // 2. Rejeita a reprojeção fora da tela (borda recém-revelada da tela).
    if (any(lessThan(prevUV, vec2(0.0))) || any(greaterThan(prevUV, vec2(1.0)))) {
        outColor = vec4(invTonemap(currCenter), 1.0);
        return;
    }

    // 3. Caixa de clipe de variância no espaço YCoCg (gamma = 1,0..1,25 ajusta ghosting contra cintilação).
    vec3 mu = m1 / 9.0;
    vec3 sigma = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
    float gamma = 1.15;
    vec3 boxMin = mu - gamma * sigma;
    vec3 boxMax = mu + gamma * sigma;

    vec3 histRGB = tonemap(sampleHistoryCatmullRom(uHistoryColor, prevUV, texSize));
    vec3 histYCoCg = rgbToYCoCg(histRGB);
    vec3 clippedHistory = yCoCgToRgb(clipAABB(boxMin, boxMax, mu, histYCoCg));

    // 4. Peso fixo. Aumente o peso para pixels reativos e use 1,0 num corte de câmera.
    float blendAlpha = 0.08;
    vec3 resolved = mix(clippedHistory, currCenter, blendAlpha);
    outColor = vec4(invTonemap(resolved), 1.0);
}
```
```plain
Mistura o frame novo com os frames anteriores, para que cada pixel vire a média de muitas visões levemente deslocadas. A parte difícil é a cor antiga que não pertence mais ali. Ela aparece como um fantasma atrás das coisas que se movem.

1. Olhe os 3 × 3 pixels em volta deste, e pegue o movimento da superfície mais próxima entre eles. Assim, a borda de um objeto se move junto com ele.
2. Siga esse movimento de volta até onde o ponto estava no frame anterior. Se isso cair fora da tela, não há nada para reaproveitar, e a cor nova fica sozinha.
3. Leia a cor antiga com um filtro mais nítido do que o normal. Um pequeno desfoque repetido em todo frame se acumularia.
4. Compare-a com as cores dos 3 × 3 pixels atuais. Se ela estiver muito fora da faixa deles, puxe-a de volta para a borda da faixa.
5. Misture 92% da cor antiga com 8% da nova. Cores muito brilhantes são comprimidas antes da mistura e restauradas depois, para que um único pixel quente não tome conta.
```

### Ghosting contra cintilação

| Ajuste | Aumentando | Diminuindo |
| --- | --- | --- |
| `gamma` da caixa de variância (`0,75` a `1,5`) | As linhas finas cintilam menos | Menos ghosting onde algo foi revelado, um pouco mais de cintilação |
| Fator de mistura `alpha` (`0,05` a `0,20`) | Reage mais depressa, quase nenhum ghosting | Bordas mais suaves quando nada se move, assenta mais devagar depois de um corte |
| Máscara reativa (partículas, texturas que rolam, vidro) | Força um `alpha` alto (`0,5–1,0`), para que efeitos sem vetores de movimento não deixem rastros | Faíscas e telas em movimento deixam rastros borrados |

---

## Escolhendo um método

| Método | Memória extra (1080p) | Custo publicado | Bordas de triângulos | Reflexos e detalhes do shader | Principal desvantagem |
| --- | --- | --- | --- | --- | --- |
| `4× MSAA` (forward) | `~66 MB` | `2,3 ms` em 1080p numa GTX 470 | Muito boa | Não | Caro num renderizador deferred, não ajuda contra a cintilação do shader |
| `FXAA` | `0 MB` | menos de `1 ms` em 1920×1200 numa GTX 480 | Boa | Não | Suaviza texturas finas, ainda cintila em movimento |
| `TAA` | `~17 MB` | meça no seu frame | Muito boa | Muito bom | Precisa de vetores de movimento corretos, pode deixar fantasmas ou borrar |

O número do MSAA vem do artigo do SMAA, e o do FXAA, do white paper da NVIDIA. As duas placas são antigas, então use os números para comparar os métodos, e meça a sua própria passada.

---

## Modos de falha comuns

- Calcular a velocidade a partir das matrizes com jitter. O jitter então entra em `currClip - prevClip` como um movimento que não existe, e o mundo inteiro parado treme e borra. Use as matrizes sem jitter.
- Ler o histórico com filtragem bilinear simples. Cada frame o borra um pouco mais enquanto a câmera se move em frações de pixel. Uma deriva lenta de 0,2 px por frame já basta para borrar um tijolo nítido. Use o filtro Catmull-Rom do código acima.
- Manter o histórico depois de um corte de câmera. A sala anterior aparece por um instante dentro da nova. Defina `blendAlpha = 1.0` por 1 frame depois de um corte.
- Mover vértices sem vetores de movimento. Grama balançando no vertex shader, ou um billboard com textura rolando, vira rastros sob o TAA. Escreva vetores de movimento para eles, ou marque-os numa máscara reativa.
