## Por que esperar pelo servidor parece errado

Num multiplayer competitivo, o servidor precisa decidir o que é verdade. Senão, um jogador com um cliente alterado poderia se teletransportar ou andar através das paredes.

O loop mais simples funciona assim:

1. O cliente vê que `D` (mover para a direita) foi apertado e envia essa entrada ao servidor.
2. O servidor simula e devolve a nova posição.
3. O cliente desenha o personagem ali.

A ida ao servidor e a volta, o ==round-trip time== (RTT), costumam levar 100 ms. Com esse loop, cada aperto é seguido de 6 frames em que nada acontece. O personagem parece pesado e sempre um pouco atrasado.

---

## Preveja agora, corrija quando o servidor responder

A ==predição no cliente== roda o código de movimento no cliente assim que uma tecla é apertada. É exatamente o código que o servidor roda. Cada entrada também recebe um número que sobe um, o seu `tick`, para que os dois lados falem sobre o mesmo momento:

```text
Linha do tempo do cliente (RTT de 100 ms, ticks de 60 Hz):
  tick 100: aperta Direita -> prevê localmente -> envia Cmd(100)  [guardado no ring buffer]
  tick 101: segura Direita -> prevê localmente -> envia Cmd(101)
  ...
  tick 106: o servidor responde: "Depois de Cmd(100), o estado autoritativo é S_100"
            1. Compare S_100 com a nossa predição salva P_100.
            2. Bate dentro de epsilon? Não faça nada.
            3. Não bate (por exemplo, outro jogador nos empurrou)?
               Volte o estado para S_100, e reprocesse Cmd(101..106) num único frame.
```

Quando a resposta do servidor para um tick chega, o cliente a compara com o que tinha previsto. Se as duas diferem, ele volta ao estado do servidor e reproduz as entradas seguintes. Esse passo se chama ==reconciliação==. O seu próprio personagem reage na hora, e o servidor continua tendo a palavra final.

---

## O código, com dois ring buffers

O cliente guarda as suas últimas 1.024 entradas, e o estado que previu depois de cada uma delas. As duas listas são ring buffers, que recomeçam do início quando enchem. `simulateMove` é a mesma função nos dois lados. `onServerAck` compara, volta e reproduz. Uma correção faria a imagem pular, então essa distância vai para `visualErrorOffset`, e a imagem alcança o lugar certo em alguns frames.

```cpp
struct InputCmd {
    uint32_t tick;
    float    moveX, moveY;
    bool     jump;
};

struct PlayerState {
    float x, y, vx, vy;
    bool  grounded;
};

// O cliente e o servidor são compilados com esta função.
PlayerState simulateMove(PlayerState s, const InputCmd& cmd, float dt) {
    s.vx = cmd.moveX * 6.0f;
    if (cmd.jump && s.grounded) { s.vy = 8.5f; s.grounded = false; }
    s.vy -= 22.0f * dt;
    s.x  += s.vx * dt;
    s.y  += s.vy * dt;
    if (s.y <= 0.0f) { s.y = 0.0f; s.vy = 0.0f; s.grounded = true; }
    return s;
}

static constexpr uint32_t BUF_SIZE = 1024; // cerca de 17 segundos a 60 Hz
InputCmd    cmdRing[BUF_SIZE];
PlayerState stateRing[BUF_SIZE];
uint32_t    clientTick = 0;
PlayerState currentState{};
Vec2        visualErrorOffset{0, 0}; // somado à posição desenhada, e encolhido a cada frame

void onClientTick(const InputCmd& rawInput, float dt) {
    ++clientTick;
    InputCmd cmd = rawInput;
    cmd.tick = clientTick;

    // 1. Preveja na hora e guarde tanto a entrada quanto o estado previsto
    currentState = simulateMove(currentState, cmd, dt);
    cmdRing[clientTick % BUF_SIZE]   = cmd;
    stateRing[clientTick % BUF_SIZE] = currentState;

    sendToServer(cmd);
}

void onServerAck(uint32_t ackTick, PlayerState authState, float dt) {
    if (ackTick > clientTick || clientTick - ackTick >= BUF_SIZE) return;

    const PlayerState& predicted = stateRing[ackTick % BUF_SIZE];
    float dx = authState.x - predicted.x;
    float dy = authState.y - predicted.y;
    if (dx * dx + dy * dy < 1e-4f) return; // a predição estava certa

    // 2. Predição errada: registre o deslocamento visual antes de trocar a simulação
    PlayerState oldRendered = currentState;

    // 3. Volte ao estado do servidor e reproduza cada entrada que ele ainda não respondeu
    PlayerState replayed = authState;
    stateRing[ackTick % BUF_SIZE] = replayed;
    for (uint32_t t = ackTick + 1; t <= clientTick; ++t) {
        replayed = simulateMove(replayed, cmdRing[t % BUF_SIZE], dt);
        stateRing[t % BUF_SIZE] = replayed;
    }
    currentState = replayed;

    // 4. Esconda uma correção pequena misturando-a
    float errX = oldRendered.x - currentState.x;
    float errY = oldRendered.y - currentState.y;
    if (errX * errX + errY * errY < 4.0f) { // < 2 metros: suaviza
        visualErrorOffset.x += errX;
        visualErrorOffset.y += errY;
    } else {
        visualErrorOffset = {0, 0}; // longe demais para misturar, então pula
    }
}
```
```plain
Move o seu próprio personagem na hora, sem esperar pelo servidor, e o corrige se o servidor discordar.

1. As regras de movimento são uma função só. O seu computador e o servidor rodam a mesma.
2. Quando você aperta uma tecla, o seu computador move o personagem na hora. Ele anota a tecla e o resultado, e envia a tecla ao servidor.
3. Algum tempo depois, o servidor responde onde você estava naquele momento. Se bater com a anotação, nada acontece.
4. Se não bater, volte à resposta do servidor, e jogue de novo, a partir dali, todas as teclas desde então.
5. Uma correção de menos de 2 metros fica escondida: a imagem desliza para o lugar certo. Uma maior pula.
```

---

## Por que as predições erram

Uma correção de vez em quando é normal. Se toda atualização puxa o personagem de volta, o que os jogadores chamam de rubber-banding, procure uma destas causas:

1. O código de movimento ou o passo de tempo são diferentes. Se o cliente se move com um `dt` variável e o servidor com passos fixos a 60 Hz, eles discordam em todo pulo. Os dois lados precisam da mesma matemática de movimento e do mesmo `dt` fixo.
2. O servidor sabe algo que o cliente não previu, como knockback, uma plataforma móvel, um buff de velocidade ou um limite de stamina. Simule isso no cliente do mesmo jeito, ou envie junto com a resposta do servidor. O `authState` precisa ter a velocidade, a flag de chão, o timer do coyote e os cooldowns, além de `x` e `y`.
3. Uma entrada se perdeu. Se o `Cmd(102)` nunca chega, o servidor pula um tick e termina em outro lugar. O UDP não reenvia pacotes perdidos, então coloque as últimas 3 a 5 entradas em cada pacote. Um `InputCmd` tem cerca de 8 a 12 bytes, e enviar quatro custa cerca de 40 bytes.

> [!TIP] Preveja você mesmo, interpole os outros
> Você pode prever o jogador local, porque sabe quais teclas estão apertadas. Dos outros, você não sabe. Eles são desenhados um pouco no passado, tipicamente de 50 a 100 ms atrás, para que sempre haja duas posições conhecidas entre as quais se mover. Isso se chama interpolação de snapshots.

## Erros comuns

- Efeitos tocam de novo durante a reprodução. Reproduzir 6 ticks roda o código deles mais uma vez, e com ele cada passo, som de pulo e flash de disparo. Coloque sons e efeitos visuais atrás de `if (!isReplaying)`.
- A câmera pula por uma correção de 2 cm. Correções pequenas são comuns, por exemplo em rampas, e um pulo a cada vez é desagradável de ver. Some os erros pequenos a `visualErrorOffset` e encolha-o a cada frame com `offset *= exp(-18 * dt)`, o que o reduz à metade a cada 40 ms, mais ou menos.
- A resposta do servidor deixa de fora parte do estado de movimento. Se ela tem `(x, y)` sem `(vx, vy, grounded, dashTimer)`, a reprodução começa com a velocidade antiga do cliente e termina mais longe do que antes.
