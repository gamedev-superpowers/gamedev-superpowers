## Por que um chão exato parece errado

A verificação mais simples pergunta duas coisas: o botão de pulo acabou de ser pressionado, e o personagem está no chão?

```cpp
if (justPressedJump && isGrounded) {
    vy = JUMP_VELOCITY;
}
```

Deixe alguém jogar isso por um minuto, e você vai ouvir: "O botão de pulo não funcionou."

O botão funcionou, mas o aperto veio tarde demais. O motivo está em como as pessoas reagem:

- Adultos saudáveis levam cerca de 213 ms para reagir a algo que veem ([Woods et al., 2015](https://doi.org/10.3389/fnhum.2015.00131)). Então ninguém consegue esperar a borda aparecer e apertar a tempo. Os jogadores antecipam o aperto.
- A 60 fps, um quadro dura só 16,67 ms.
- Um jogador que corre em direção a um penhasco quer pular na própria borda. Quando o aperto chega 2 a 5 quadros atrasado (33 a 83 ms), os pés já saíram do chão.
- A verificação acima ignora esse aperto, e o personagem cai no buraco.

Com ==coyote time==, o jogo ainda aceita o pulo por um curto período depois que o personagem saiu de uma borda, tipicamente de 80 a 120 ms. O nome vem do Coiote do Papa-Léguas, que corre sobre o ar por um instante antes de cair.

---

## Coyote time e input buffer no mesmo controlador

O coyote time ajuda quando o aperto chega um pouco atrasado, depois que o personagem já saiu da borda. O ==input buffering== ajuda quando ele chega um pouco cedo, logo antes de os pés tocarem o chão.

As duas coisas cabem no mesmo controlador pequeno. Ele tem dois temporizadores que contam para baixo, e eles contam segundos, nunca quadros:

```cpp
struct JumpController {
    static constexpr float COYOTE_TIME  = 0.11f; // 110 ms grace after walking off ledge
    static constexpr float BUFFER_TIME  = 0.10f; // 100 ms memory before landing
    static constexpr float JUMP_SPEED   = 11.5f;
    static constexpr float CUT_MULT     = 0.50f; // release jump early for short hop

    float coyoteTimer = 0.0f;
    float bufferTimer = 0.0f;
    bool  wasJumping  = false;
    bool  cutReady    = false; // this jump may still be cut short

    void step(float dt, bool grounded, bool jumpPressed, bool jumpHeld, float& vy) {
        // 1. Refresh coyote timer only while grounded and not on the takeoff frame.
        if (grounded && !wasJumping) {
            coyoteTimer = COYOTE_TIME;
        } else {
            coyoteTimer = std::max(0.0f, coyoteTimer - dt);
        }

        // 2. Refresh jump buffer on a fresh button edge.
        if (jumpPressed) {
            bufferTimer = BUFFER_TIME;
        } else {
            bufferTimer = std::max(0.0f, bufferTimer - dt);
        }

        // 3. Jump if both windows are open, then close both.
        if (bufferTimer > 0.0f && coyoteTimer > 0.0f) {
            vy = JUMP_SPEED;
            coyoteTimer = 0.0f; // no second jump during the coyote window
            bufferTimer = 0.0f; // no second jump from the same press
            wasJumping  = true;
            cutReady    = true;
        }

        // 4. Clear takeoff lock once upward velocity separates from floor
        if (!grounded || vy <= 0.0f) {
            wasJumping = false;
        }

        // 5. Variable jump height: letting go while rising trims upward speed, once per jump
        if (cutReady && !jumpHeld && vy > 0.0f) {
            vy *= CUT_MULT;
            cutReady = false;
        }
    }
};
```
```plain
Um pulo que perdoa pequenos erros de tempo, com dois temporizadores de contagem regressiva.

1. O primeiro fica cheio enquanto você está no chão. Depois que você sai de uma borda, ele corre por 110 ms.
2. O segundo começa quando você aperta pular, e corre por 100 ms.
3. Se nenhum dos dois acabou, você pula. Os dois são zerados, para que um aperto dê um pulo só.
4. Se você soltar o botão na subida, a velocidade cai pela metade, e o pulo fica mais curto. Isso acontece só uma vez por pulo.
```

---

## Valores típicos

| Ajuste | Faixa típica | Quando é curto demais | Quando é longo demais |
| --- | --- | --- | --- |
| Janela do coyote | 80 a 120 ms (5 a 7 quadros a 60 Hz) | Pulos falham, e os jogadores culpam o controle | O personagem pula visivelmente do ar |
| Buffer de pulo | 80 a 120 ms (5 a 7 quadros a 60 Hz) | Alguns pulos em sequência rápida falham | O personagem dá um pulinho depois que o jogador mudou de ideia |

Celeste usa cerca de 100 ms para a janela do coyote (6 quadros a 60 Hz). Também empurra o personagem em cantos que a cabeça só toca (correção de canto), e reduz a gravidade no topo do pulo pela metade.

> [!WARNING] Não esconda uma verificação de chão que pisca
> Se pulos se perdem enquanto os jogadores ficam em uma rampa ou na junção entre dois blocos, a verificação de chão provavelmente alterna entre `true` e `false` de um passo para o outro. Conserte isso primeiro, por exemplo com um raio curto para baixo e um limite de inclinação do chão. O coyote time só esconderia o bug até alguém descer uma rampa íngreme.

---

## Erros comuns

- Deixar o temporizador correndo depois de um pulo. Se `coyoteTimer` não for zerado quando o personagem pula, um segundo toque dentro de 100 ms dá um segundo pulo no ar.
- Confiar na verificação de chão no primeiro quadro do pulo. Ela muitas vezes roda antes de o personagem ter subido, então `grounded` ainda é `true` e enche `coyoteTimer` de novo. Use uma flag como `wasJumping`, ou verifique se `vy <= 0`.
- Contar quadros. `coyoteFrames = 6` significa 100 ms a 60 Hz, 42 ms a 144 Hz e 200 ms a 30 Hz. Subtraia `dt`.
- Trocar para a pose de queda no primeiro quadro no ar. Um pulo que o jogo permite então parece um erro. Mantenha a pose de corrida por 2 a 3 quadros, ou até o personagem cair mais rápido que um pequeno limite.
