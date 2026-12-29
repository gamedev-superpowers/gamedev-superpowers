## O tiro que você não vê em um replay

Uma partida de dez segundos a 60 ticks por segundo dura 600 ticks. Salve um comando por imagem em uma tela de 30 Hz e você terá apenas 300 comandos. Qual dos dois ticks sob a imagem 69 disparou o tiro?

Um ==replay de entradas== registra o que a simulação consumiu. Se o tiro foi disparado no tick 137, o comando pertence à posição 136 de um array com índice zero. A entrada pode vir de um humano, de um pacote de rede ou de um bot de teste. A reprodução lê essa posição mesmo que a tela pule uma imagem.

Experimente isto na demo. Defina a variação de passo como zero e deixe a semente do quique em paz. Os dois replays devem coincidir. Mude apenas a semente. No primeiro quique no chão, a bola pousa na posição gravada, mas sai com uma velocidade horizontal diferente. Dá para pegar o erro antes que os caminhos se separem.

## Escolha o que precisa recuperar

Um fantasma de corrida precisa de um caminho convincente. Um testador investigando um tiro perdido precisa da arma, do tempo de recarga e de cada decisão que levou ao tiro. São orçamentos de gravação diferentes.

| Gravação de dez segundos | Layout | Carga útil |
| --- | --- | --- |
| Comandos de um jogador | 600 ticks × 1 byte | 600 bytes |
| Um fantasma a 20 amostras/s | 200 amostras × 3 coordenadas × 4 bytes | 2.400 bytes |
| Trilhas de posição para 100 atores | 100 × 2.400 bytes | 240.000 bytes |

Essas contas supõem espaçamento fixo entre as amostras e deixam de fora cabeçalhos, rotações e compressão. Um ==snapshot== pode carregar tanto estado quanto o caso de uso precisar. Para um fantasma, interpole entre as amostras e marque os teletransportes como cortes. Para **retomar a partida**, você também precisa de tudo o que pode afetar o próximo tick, incluindo temporizadores, eventos pendentes e o estado atual de cada fluxo de aleatoriedade do gameplay.

## Grave uma partida e quebre um comando

Rode isto com Python 3. O jogador anda uma unidade a cada tick com o botão da direita pressionado. Um tiro gasta uma bala. Não há outros atores nem sorteios aleatórios, então posição e munição são o mundo inteiro.

O cabeçalho de 20 bytes guarda uma etiqueta de formato de quatro bytes, dois números de 16 bits para a versão do build e a taxa de ticks, uma contagem de comandos de 32 bits e dois valores iniciais com sinal de 32 bits. Os 600 bytes de comando vêm em seguida, na ordem dos ticks. O rastro de diagnóstico, separado, permite comparar o replay com a partida original.

```python
from struct import Struct

HEADER = Struct("<4sHHIii")
RIGHT, FIRE = 1, 2
BUILD, HZ = 7, 60

def step(state, command):
    x, ammo = state
    if command & RIGHT:
        x += 1
    if command & FIRE and ammo:
        ammo -= 1
    return x, ammo

def record(start, commands):
    header = HEADER.pack(b"RPL1", BUILD, HZ, len(commands), *start)
    trace = []
    state = start
    for command in commands:
        state = step(state, command)
        trace.append(state)
    return header + commands, trace

def compare(blob, trace, interval):
    tag, build, hz, count, x, ammo = HEADER.unpack_from(blob)
    if (tag, build, hz) != (b"RPL1", BUILD, HZ):
        raise ValueError("Incompatible replay")
    if len(blob) != HEADER.size + count or len(trace) != count:
        raise ValueError("Wrong number of ticks")
    state = x, ammo
    for tick, command in enumerate(blob[HEADER.size:], 1):
        state = step(state, command)
        if tick % interval and tick != count:
            continue
        for name, expected, actual in zip(("x", "ammo"), trace[tick - 1], state):
            if expected != actual:
                return tick, name, expected, actual
    return None

commands = bytearray([RIGHT] * 600)
commands[136] |= FIRE
blob, trace = record((40, 3), bytes(commands))
assert len(blob) == 620
assert compare(blob, trace, 1) is None

broken = bytearray(blob)
broken[HEADER.size + 136] &= ~FIRE
print(compare(broken, trace, 60))
print(compare(broken, trace, 1))
```
```plain
Grava um jogo como apertos de botão e nada mais, e encontra o momento em que um replay dá errado.

1. A gravação começa com a versão do jogo e o estado inicial. Depois vem um byte por tick para os botões. 600 ticks ocupam 620 bytes.
2. Para reproduzir, comece do mesmo estado e envie os mesmos botões. As mesmas regras levam ao mesmo jogo.
3. Para conferir, compare o estado com o gravado.
4. O teste remove um tiro no tick 137. Uma checagem a cada 60 ticks o aponta no tick 180, e uma checagem em cada tick aponta o correto.
```

A primeira linha imprime `(180, 'ammo', 2, 3)`. A segunda imprime `(137, 'ammo', 2, 3)`. As duas execuções terminam em x = 640. Uma trilha de posição perfeita teria escondido o tiro que faltou.

## Até onde você precisa olhar para trás?

No tick 120, os campos amostrados coincidiam. No tick 180, eles diferiam. Pelo menos uma mudança aconteceu entre os ticks 121 e 180. Uma diferença anterior também poderia ter aparecido e sumido entre as amostras. Experimente adicionar uma recarga no tick 150 nas duas simulações. A comparação a cada segundo deixará passar o tiro perdido por completo.

Em uma partida longa, compare verificações compactas em intervalos. Guarde um rastro detalhado em torno de uma falha reproduzível, ou capture um quando conseguir reproduzi-la. Um checksum sozinho não diz qual era a munição esperada. Dois replays podem até repetir o mesmo erro, e por isso a execução original é uma referência tão útil.

## Busque sem recomeçar

Salve um ==checkpoint== restaurável a cada 120º tick, incluindo o início no tick zero. Para inspecionar o tick 137, carregue o estado **depois** do tick 120 e aplique os comandos 121 a 137. Isso custa 17 passos. Começar no comando 120 aplicaria esse comando duas vezes.

Com esse espaçamento, uma busca precisa de no máximo 119 passos. Se cada checkpoint ocupa 64 KiB, um log de dez segundos com checkpoints em 0, 120, 240, 360, 480 e 600 custa mais 384 KiB. Quando o armazenamento estiver apertado, experimente dobrar o espaçamento e depois meça quanto tempo leva a pior busca.
