## O canto custa tanto quanto o meio

O headset de 2015 da Valve desenhava 1512 por 1680 pixels para cada olho, 90 vezes por segundo. São 457 milhões de pixels por segundo para os dois olhos, antes de qualquer pixel ser desenhado duas vezes. Depois, a distorção da lente joga fora os cantos. Com a ==hidden-area mesh== no lugar, a contagem caiu para cerca de 378 milhões, 17 por cento a menos, para uma imagem que parece a mesma.

Dá para conferir a geometria no papel. Um círculo tão alto quanto aquele buffer tem raio de 840 pixels e é cortado um pouco nas laterais. Ele cobre cerca de 84 por cento do retângulo. A demo conta a própria máscara a partir de um desenho real e obtém 16 por cento escondidos. Cada headset tem o seu formato de lente, então pegue a malha do runtime e nunca monte um círculo por conta própria.

## Por que a ordem importa

A GPU pode comparar a profundidade de um pixel com o buffer antes de rodar o pixel shader. Se algo mais próximo já está ali, o shader nem começa. A malha usa isso. Ela é desenhada primeiro, na menor profundidade que o buffer pode guardar, então todo triângulo posterior nos cantos perde.

Três detalhes decidem se isso funciona:

- **Posição.** O OpenXR fornece os pontos em um plano a um metro na frente do olho. Eles precisam da matriz de projeção daquele olho. Os dois olhos não são imagens espelhadas em todo headset.
- **Profundidade.** Sobrescreva a profundidade projetada com o valor mais próximo. Isso é 0 na configuração usual e 1 com Z invertido (reversed Z).
- **Culling.** Desligue. O OpenVR avisa que o enrolamento pode ser diferente entre headsets e entre os olhos.

A malha não faz nada para passes que ignoram a profundidade. Um céu desenhado com o teste de profundidade desligado sombreia os cantos. Todo efeito de tela cheia também. O OpenXR oferece ainda a malha oposta, a área visível, e desenhar um efeito com ela, em vez de um triângulo de tela cheia, devolve a economia.

## Preto ao lado da imagem

A primeira versão da demo tinha um defeito que vale conhecer. Comparamos a imagem da lente com a malha ligada e desligada, e 224 de 184.320 pixels eram diferentes. A lente lia até a borda da malha. A filtragem de textura mistura pixels vizinhos, e o MSAA mistura samples dentro de um pixel, então um pouco de preto vazava. Terminamos o círculo da lente 2 por cento antes da malha, e a diferença caiu a zero.

Bloom e blur leem bem além de um pixel. A Unity tem uma configuração para isso, `XRSettings.occlusionMaskScale`, que move a máscara para fora para que um blur encontre cores reais. O anel extra de pixels precisa ser pago.

## Um controlador que age cedo

Agora, os picos. O temporizador que você lê pertence ao frame anterior, e um ou dois frames a mais já estão na fila. Se você reage quando um frame atrasa, pelo menos mais um frame atrasado vem depois.

A resposta da Valve tem três regras. A 90 Hz, o frame dura 11,1 ms:

| Regra | Condição | Ação |
| --- | --- | --- |
| Alto demais | Último frame acima de 90 por cento, 10.0 ms | Baixe dois níveis |
| Caminhando para lá | Último frame acima de 85 por cento, 9.4 ms, e uma reta pelos frames recentes passa de 90 por cento | Baixe dois níveis |
| Folga sobrando | Últimos três frames abaixo de 70 por cento, 7.8 ms | Suba um nível |

Depois de qualquer mudança, ele espera dois frames, para julgar o tamanho novo e não o antigo.

Os níveis ficam 15 por cento separados em pixels, não em largura. Um passo acima a partir de pouco abaixo de 70 por cento cai perto de 80 no máximo, bem longe da linha de queda. Essa folga é o que impede o tamanho de oscilar.

Aqui está o controlador inteiro em Python 3, com um pico de fumaça para testá-lo. O modelo de custo é nosso: 15 por cento do frame não depende de pixels, e a fumaça cheia acrescenta 90 por cento ao trabalho com pixels.

```python
from math import sqrt

VSYNC = 1000 / 90
LOW, PREDICT, HIGH = 0.70 * VSYNC, 0.85 * VSYNC, 0.90 * VSYNC

# Cada passo sombreia 15% mais pixels. O nível 0 repete o menor tamanho.
levels = [0.8]
scale = 0.8
while scale <= 1.4:
    levels.append(scale)
    scale *= sqrt(1.15)

def choose(level, waited, ms):
    """ms[-1] é o último frame terminado. Devolve o nível a usar em seguida."""
    down = 1 if level == 2 else level - 2
    rise = ms[-1] - ms[-2]
    if waited >= 5:
        rise = max(rise, (ms[-1] - ms[-3]) / 2)
    if waited >= 3 and ms[-1] > HIGH:
        level = down
    elif waited >= 4 and ms[-1] > PREDICT and ms[-1] + rise > HIGH:
        level = down
    elif waited >= 5 and max(ms[-3:]) < LOW:
        level += 1
    return max(0, min(level, len(levels) - 1))

def play(adaptive, full_cost=9.5, visible=0.83):
    level = queued = 4
    changed, late, ms = -9, 0, [8.0, 8.0, 8.0]
    for frame in range(300):
        level = queued                        # a escolha do frame anterior chega agora
        if adaptive:
            queued = choose(level, frame - changed, ms)
            if queued != level:
                changed = frame
        size = levels[level] if adaptive else 1.0
        smoke = min(1, max(0, frame - 100) / 14) if frame < 200 else 0
        pixels = size * size * visible * (1 + 0.9 * smoke)
        ms.append(full_cost * (0.15 + 0.85 * pixels))
        late += ms[-1] > VSYNC
    return late, max(ms)

for name, adaptive, visible in [("neither", False, 1.0), ("mesh only", False, 0.83), ("mesh + adaptive", True, 0.83)]:
    late, worst = play(adaptive, visible=visible)
    print(f"{name:16} {late:3} late frames, worst {worst:.1f} ms")
```

Ela imprime:

```text
neither           96 late frames, worst 16.8 ms
mesh only         93 late frames, worst 14.2 ms
mesh + adaptive    0 late frames, worst 10.2 ms
```

A malha sozinha quase não muda o número de frames atrasados. Ela baixa cada frame na mesma proporção, e este pico é maior que essa proporção. O seu valor é o espaço que dá ao controlador: a imagem fica maior antes, durante e depois da fumaça. Faça a fumaça chegar em 3 frames em vez de 14 e rode de novo: um frame atrasa. Um controlador que lê o passado não consegue ver um salto que acontece entre dois frames.

## Mude o viewport, não o alvo

Criar um render target leva tempo, e fazer isso no meio de um pico piora o pico. Aloque uma vez no maior tamanho e desenhe em uma parte dele. Todo shader que lê o buffer então precisa do tamanho da parte em uso. Esqueça um, e esse efeito desliza ou estica sempre que o tamanho muda.

O maior tamanho custa memória o tempo todo. A Valve lista 342 MB por olho para 1,4 vez a resolução com MSAA 8x, e 97 MB em 1.0 com 4x. Olhos desenhados um depois do outro podem compartilhar um único alvo.

## Até onde vai

A primeira versão da Valve descia até 0.65. O texto ficava muito difícil de ler, então a versão posterior para em cerca de 0.8. Se o nível mais baixo ainda for lento demais, ela pede ao headset que mostre cada frame duas vezes e o gire para acompanhar a cabeça.

Deixe também uma parte da GPU sem uso. O compositor e a área de trabalho também precisam dela, e a Valve planeja 10.0 ms dos 11.1 por esse motivo.

## Quando dá errado

| O que você vê | Causa provável | Correção |
| --- | --- | --- |
| Os cantos ficam pretos, o tempo da GPU é o mesmo | A máscara é desenhada depois da cena, ou o frame espera pela CPU | Desenhe-a primeiro; confira qual processador está atrasado |
| Borda escura na beira da visão | Blur ou bloom lê os cantos mascarados | Aumente a máscara para fora, ou limite as amostras à área visível |
| Um olho tem um crescente faltando | Os dois olhos usam a mesma máscara ou a mesma projeção | Busque e posicione-a por olho |
| A máscara fica errada depois que o jogador ajusta o headset | O evento de mudança é ignorado | Busque a máscara de novo para essa visão |
| Um engasgo a cada mudança de tamanho | Um novo target é criado | Mude só o viewport |
| O tamanho oscila em uma cena parada | Os limites de subida e descida estão perto demais para o tamanho do passo | Mantenha o passo menor que a folga entre eles |
| O tamanho cai mas o tempo da GPU não | O custo está em sombras, vértices ou um passe de tamanho fixo | Faça o profile por passe; pixels não são o problema |

## Fontes

- Alex Vlachos, *Advanced VR Rendering*, GDC 2015, páginas 59 a 64: https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf
- Alex Vlachos, *Advanced VR Rendering Performance*, GDC 2016, páginas 41 a 47: https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf
- Valve, *The Lab Renderer*, ValveCamera.cs: https://github.com/ValveSoftware/the_lab_renderer/blob/master/Assets/TheLabRenderer/Scripts/ValveCamera.cs
- Khronos, *XrVisibilityMaskKHR*: https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrVisibilityMaskKHR.html
- Valve, *IVRSystem::GetHiddenAreaMesh*: https://github.com/ValveSoftware/openvr/wiki/IVRSystem::GetHiddenAreaMesh
- Unity, *XRSettings.occlusionMaskScale*: https://docs.unity3d.com/ScriptReference/XR.XRSettings-occlusionMaskScale.html
