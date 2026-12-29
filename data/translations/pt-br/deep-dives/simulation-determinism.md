## Duas chegadas válidas, uma moeda

No tick 108, dois corredores chegam à moeda 3. Um worker informa o ator 12 primeiro em uma execução, e o ator 7 primeiro em outra. Os dois workers registraram a colisão corretamente. Se o jogo entrega a moeda assim que um relatório chega, o worker mais rápido decide quem vence.

Um lock pode impedir que os workers escrevam no mesmo slot. Ainda assim, deixa qualquer um dos dois chegar primeiro. Na demo, ative **Resolve by actor ID** e observe a próxima chegada. As duas execuções agora fazem a mesma escolha.

## Separe a decisão do relatório

Há dois lugares em que a ordem importa.

- Quando você **entrega** uma moeda, a ordem pode mudar o placar. Reúna todas as reivindicações do tick antes de decidir quem vence.
- Quando você **compara** duas execuções, a ordem pode mudar os bytes que você lê, mesmo que os placares coincidam. Use uma ordem de campos consistente e ordene os jogadores pelo ID persistente.

Este jogo entrega cada moeda ao menor ID elegível em caso de empate. Essa regra é fácil de testar, embora favoreça sempre o mesmo jogador nos empates. Um jogo poderia, em vez disso, dar prioridade a quem perdeu o empate anterior. Nesse caso, o vencedor anterior passa a fazer parte do estado salvo.

## Teste todas as ordens de três relatórios

Rode isto com Python 3. Um worker viu o ator 7 tocar duas moedas. Outro viu o ator 12 chegar a uma delas. Três relatórios têm seis ordens de chegada possíveis. Todas devem produzir os mesmos placares.

```python
from itertools import permutations
from struct import Struct

ROW = Struct("<II")  # ID do jogador, placar
claims = [(3, 12), (3, 7), (4, 7)]

def resolve(events, players, stable):
    scores = dict.fromkeys(players, 0)
    winner = {}
    for coin, actor in events:
        if coin not in winner or (stable and actor < winner[coin]):
            winner[coin] = actor
    for actor in winner.values():
        scores[actor] += 1
    return scores

def encode(scores, canonical):
    rows = sorted(scores.items()) if canonical else scores.items()
    return b"".join(ROW.pack(actor, score) for actor, score in rows)

def outcomes(stable, canonical):
    return {
        encode(resolve(events, players, stable), canonical)
        for events in permutations(claims)
        for players in [(7, 12), (12, 7)]
    }

assert resolve(claims, [7, 12], True) == {7: 2, 12: 0}
print(len(outcomes(False, True)))
print(len(outcomes(True, False)))
print(len(outcomes(True, True)))
```
```plain
Dois jogadores chegam a uma moeda no mesmo instante. Todo computador precisa entregá-la ao mesmo jogador, mesmo que a notícia chegue em ordem diferente.

1. Teste todas as ordens em que três capturas podem chegar, e as duas ordens em que os jogadores podem ser listados.
2. Com "quem chega primeiro leva", o vencedor depende da ordem. Se vence o jogador de número mais baixo, não depende.
3. O resultado também é escrito em uma ordem fixa. Do contrário, dois resultados iguais pareceriam diferentes.
4. O programa conta quantos resultados diferentes saem. São 2 sem a primeira regra, 2 sem a segunda, e 1 com as duas.
```

A saída é **2, 2, 1**. No primeiro teste há dois vencedores para a moeda disputada entre as execuções. No segundo, o mesmo jogador vence sempre, mas as linhas às vezes saem invertidas. Só o terceiro produz um único resultado em uma ordem de bytes.

Este atalho funciona porque qualquer corredor elegível pode ganhar um número qualquer de moedas, e somar pontos não depende da ordem das entregas. Se pegar a primeira moeda encher o último espaço do inventário, você também precisa de uma ordem estável para resolver as próprias moedas.

## Escolha o que registrar

O exemplo escreve dois valores de 32 bits por jogador, com uma ordem de bytes fixa. Com 100 jogadores e 60 ticks por segundo, guardar essas linhas custa 48.000 bytes por segundo, ou 2,88 MB por minuto, antes de qualquer posição ou temporizador. Uma verificação de quatro bytes por tick ocuparia só 240 bytes por segundo. Calculá-la, porém, ainda exige ler os campos.

Quando uma verificação falha, compare os campos nomeados da execução original e do replay. Se os placares coincidem, inspecione o próximo pedaço de estado que poderia afetar a partida. Um fluxo aleatório pode já estar um sorteio adiante enquanto cada posição na tela ainda coincide. Uma verificação compacta pode deixar passar uma diferença se dois estados dão o mesmo valor ou se você deixou o campo alterado de fora.

## Defina quais execuções precisam concordar

Comece com um mundo novo, o mesmo build e a mesma sequência de entradas. Inverta o armazenamento das entidades e varie o número de workers. Depois mude a taxa de exibição mantendo os ticks da simulação fixos. Se você oferece replay em outra CPU ou compilador, rode a gravação lá também.

O Box2D traz um exemplo útil. O teste falling-hinges compara o passo em que os corpos vão dormir com um hash das transformações finais deles. Duas execuções podem se acomodar na mesma pose em momentos diferentes. Registrar as duas medidas pega uma falha que cada uma sozinha poderia deixar passar.
