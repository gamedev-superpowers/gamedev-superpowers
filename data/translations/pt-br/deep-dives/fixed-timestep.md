## Por que um passo grande muda um pulo

Seu personagem decola a 10 m/s. A gravidade tira 20 m/s de velocidade para cima a cada segundo. No papel, o pulo chega ao topo com 2,5 m depois de meio segundo. O seu jogo atualiza a velocidade primeiro e depois move usando a nova velocidade. Essa escolha se chama ==Euler semi-implícito==.

A 60 Hz você perde cerca de 0,333 m/s antes de cada movimento. A 30 Hz você perde o dobro antes do primeiro movimento. Uma borda a 2,38 m pega um pulo e deixa passar o outro.

| Taxa de simulação | Duração do passo | Maior posição amostrada | Diferença para 60 Hz |
| --- | --- | --- | --- |
| 144 Hz | 6,94 ms | 2,465 m | +4,9 cm |
| 60 Hz | 16,67 ms | 2,417 m | 0 cm |
| 30 Hz | 33,33 ms | 2,333 m | −8,3 cm |
| 15 Hz | 66,67 ms | 2,178 m | −23,9 cm |

Você pode conferir a tabela com `y(n) = 10nh − 10h²n(n + 1)`, em que h é o passo em segundos e n conta os passos completos. Isso soma as velocidades depois de cada atualização da gravidade. A 15 Hz, o meio segundo cai entre os passos 7 e 8. Avalie os passos inteiros e você vai achar a maior amostra no passo 7.

## Carregue o tempo que sobrou

Dê à física um passo fixo e deixe a tela rodar por conta própria. Um quadro de 40 ms com um acumulador vazio compra dois ticks de 60 Hz. Os 6,67 ms restantes contam para o próximo tick. Em uma tela rápida, um quadro pode não comprar tick nenhum.

A mesma regra vale para um toque de botão. Um aperto que chega em um quadro sem tick precisa sobreviver até que um tick o consuma. Se um quadro rodar três ticks, um único aperto deve dar apenas um pulo.

## Rode o mesmo pulo em três telas

Rode este exemplo em Python 3. Cada tela fornece um segundo de tempos de quadro. Contamos o tempo em nanossegundos inteiros multiplicados pela taxa da física, então um tick sempre custa exatamente um bilhão de unidades. Isso evita arredondar um tick de 60 Hz para 16 ms.

```python
SECOND = 1_000_000_000
HZ = 60
H = 1 / HZ

class Jump:
    def __init__(self):
        self.credit = self.ticks = self.dropped = 0
        self.y = self.previous = self.speed = self.peak = 0.0
        self.pending = False

    def frame(self, elapsed_ns, pressed=False):
        self.pending |= pressed
        self.credit += elapsed_ns * HZ
        steps = 0
        while self.credit >= SECOND and steps < 5:
            self.previous = self.y
            if self.pending:
                self.speed = 10.0
                self.pending = False
            self.speed -= 20 * H
            self.y += self.speed * H
            self.peak = max(self.peak, self.y)
            self.credit -= SECOND
            self.ticks += 1
            steps += 1

        # Local slow-motion policy. Keep the fraction for interpolation.
        skipped, self.credit = divmod(self.credit, SECOND)
        self.dropped += skipped
        alpha = self.credit / SECOND
        return self.previous + alpha * (self.y - self.previous)

for fps in (30, 60, 144):
    game = Jump()
    last = 0
    for frame in range(1, fps + 1):
        now = frame * SECOND // fps
        picture = game.frame(now - last, pressed=(frame == 1))
        last = now
    assert game.ticks == 60 and game.dropped == 0
    assert abs(game.peak - 145 / 60) < 1e-9
    print(fps, game.ticks, round(game.peak, 3))

hitch = Jump()
hitch.frame(110_000_000)
assert (hitch.ticks, hitch.dropped, hitch.credit) == (5, 1, 600_000_000)
```
```plain
O mesmo pulo a 30, 60 e 144 quadros por segundo. Ele atinge a mesma altura todas as vezes, porque o jogo conta em passos próprios.

1. Cada quadro soma o tempo que passou a uma conta.
2. Enquanto a conta tiver um sessenta avos de segundo, gaste-o em um passo do jogo. O tempo é contado em nanossegundos inteiros, então nada se perde no arredondamento.
3. Depois de um travamento longo, dê no máximo cinco passos e descarte o resto. Caso contrário, o jogo teria cada vez mais para recuperar a cada quadro.
4. O que sobra na conta é menos que um passo. Ele diz quanto desenhar o jogador entre as duas últimas posições.
5. O teste confere que as três taxas de quadro dão 60 passos e a mesma altura.
```

As três execuções mostram 60 ticks e um pico de 2,417 m. A 144 Hz, o primeiro quadro chega antes do primeiro tick. A 60 Hz também, por menos de um nanossegundo, porque 1/60 de segundo não cabe em nanossegundos inteiros. Mova a linha que zera `pending` para fora do laço, para que ela rode no fim de cada quadro. O teste a 30 Hz continua passando, mas os testes a 60 e 144 Hz perdem o pulo.

## O que o jogador vê entre os ticks

A 144 imagens por segundo, 60 poses precisam cobrir o segundo inteiro. Mostrar a pose mais nova diretamente faz algumas poses ficarem em tela por duas imagens e outras por três. O `picture` devolvido mistura as duas últimas poses usando a fração que sobrou.

Com uma fração de 0,4, você vê uma pose 40% do caminho do tick anterior até o mais recente. Isso é 0,6 tick atrás do último tick **completo**, ou um tick inteiro atrás do **tempo decorrido** quando nenhum tempo foi descartado. Use a pose misturada para desenhar. Passá-la ao próximo passo de colisão faria a física depender de novo do tempo da tela.

## Quando o orçamento de passos acaba

Um tick que leva 18 ms para ser calculado não consegue acompanhar um relógio de 16,67 ms. O trabalho de recuperação atrasa a próxima imagem e cria mais trabalho. Esse ciclo de realimentação é a ==espiral da morte==.

O exemplo limita cada quadro a cinco passos. Um travamento de 110 ms fornece 6,6 ticks. O exemplo roda cinco, descarta um tick inteiro de tempo decorrido e leva 0,6 para a frente. Isso deixa o jogo local mais lento. Em uma partida em rede, descartar um comando numerado pode mudar o vencedor. Mantenha a sequência de comandos intacta e use a política de recuperação ou ressincronização do jogo.

## O que mais pode mudar o resultado?

O teste dá a cada execução o mesmo comando no mesmo tick. Um único bit pendente junta vários apertos antes de um tick. Coloque em fila eventos com carimbo de tempo se o número ou a ordem deles importar. Quando um motor já controla a atualização fixa, use esse callback e as regras de tempo dele.

Duas máquinas ainda podem discordar sobre a ordem de contatos simultâneos ou sobre o arredondamento de contas. Os testes de determinismo do Box2D exercitam compiladores e arquiteturas de CPU diferentes. Se você promete compatibilidade de replay, teste a mesma gravação em cada alvo que suportar.
