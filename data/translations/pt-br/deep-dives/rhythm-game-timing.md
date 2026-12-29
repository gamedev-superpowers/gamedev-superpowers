## O problema: dois relógios e um jogador no meio

Um gráfico diz que uma nota cai na batida 33. O jogo desenha frames em um relógio, a placa de som toca amostras em outro, e o jogador ouve o resultado alguns milissegundos depois de ele ser misturado. Um jogo de ritmo só é justo se os três concordarem sobre quando a batida 33 aconteceu.

O começo tentador é somar o tempo do frame a um cronômetro quando a música começa. Funciona para um verso. Depois uma travada, uma janela pausada ou uma deriva simples entre os dois relógios empurra o gráfico para longe da música, e nada o traz de volta.

---

## A música é o relógio

Leia o tempo do ==sistema de áudio==, e faça todo o resto segui-lo. Uma nota não é "3,2 segundos depois que a fase começou", e sim "neste tanto de amostras dentro da música".

```text
songTime = audioClock - scheduledStart - audioOffset
beat     = songTime * bpm / 60            (andamento constante)
```

Dois detalhes do motor estragam a versão simples. A posição de reprodução geralmente avança em ==blocos==, um buffer misturado por vez, então vários frames podem ler o mesmo valor. E o valor descreve o que foi misturado, não o que já chegou ao alto-falante.

O guia do Godot resolve o primeiro somando o tempo desde a última mistura, e o segundo subtraindo a latência de saída informada. O desenvolvedor de Rhythm Quest agenda a música antecipadamente no relógio de áudio da Unity e depois ajusta uma reta entre o tempo do frame e o tempo do áudio sobre as últimas 15 leituras, então a posição se move suavemente e nunca volta atrás. Também vale comparar o resultado com a fonte de áudio de tempos em tempos, porque um único ponto de início não percebe um underrun.

---

## Julgue o toque, não o frame

Um toque é lido em um frame, mas aconteceu antes disso. Use o carimbo de tempo do próprio evento quando o motor fornecer um, converta-o para tempo da música, subtraia o desvio de entrada e compare com a nota:

```text
error = pressSongTime - inputOffset - noteTime     // negativo é cedo
judge = first window with abs(error) <= window
```

Depois defina as regras sobre as quais os jogadores vão discutir:

- Cada toque acerta no máximo uma nota: normalmente a mais antiga ainda não julgada dentro do alcance.
- Uma nota que passa da janela externa sem toque é um erro.
- Uma nota longa precisa de uma regra própria para soltar e apertar de novo.

---

## Janelas são números, então publique-os

As janelas padrão do StepMania, pelo código-fonte dele, são **22,5, 45, 90, 135 e 180 ms** de cada lado da nota. O osu! ajusta suas três janelas conforme a dificuldade do gráfico: na configuração do meio elas são cerca de **50, 100 e 150 ms**, e na mais difícil, cerca de **20, 60 e 100 ms**. Rhythm Quest tem apenas acerto e erro, e o desenvolvedor diz que um toque pode ficar 125 ms fora e ainda contar.

Janelas apertadas recompensam a maestria e punem cada milissegundo de latência não corrigido. Escolha primeiro a janela externa, a partir de quão atrasado um iniciante pode estar e ainda sentir que tocou a nota.

---

## Calibração

Nenhuma fórmula dá o atraso da TV ou do fone sem fio de um jogador. Meça-o com o jogador.

Um teste de toque contra um ==som== mede o atraso do áudio mais o atraso de entrada. Um teste de toque contra um ==flash== mede o atraso da imagem mais o atraso de entrada. A diferença é o desvio entre áudio e vídeo. Rhythm Doctor, segundo o desenvolvedor de Rhythm Quest, primeiro deixa você alinhar imagem e som, e depois toca para medir a entrada.

A tela de Rhythm Quest foi refeita várias vezes. Observando pessoas usarem uma versão inicial, a equipe descobriu que algumas acabavam mais longe do tempo do que se tivessem pulado o teste. Um fluxo posterior mostra um tambor sendo tocado, para que o jogador possa primeiro decidir se algo está errado.

---

## Sons que respondem a um toque

Se o som do acerto toca quando o toque chega, ele está atrasado pelo atraso inteiro de saída. Uma resposta é ==agendar== o som no tempo da nota antes de o jogador tocar. Ele cai exatamente na batida, e também toca quando o jogador erra, o que você precisa aceitar ou esconder com um som de erro por cima. Efeitos visuais não podem ser previstos assim: um golpe de espada para um toque que nunca veio precisa ser desfeito.

---

## O gráfico

Guarde o gráfico como dados em ==batidas==, com uma lista de andamentos e um desvio em segundos até a primeira batida. O simfile do StepMania faz isso: compassos divididos em linhas iguais, uma lista de mudanças e paradas de andamento por batida, e um desvio a partir do início do áudio. Os tempos em segundos podem então ser calculados uma vez, no carregamento.

---

## Teste

- Toque uma música de cinco minutos com um clique em cada batida e grave a saída: o último clique tem de estar tão próximo da música quanto o primeiro.
- Arraste a janela, bloqueie a tela e tire o fone no meio da música.
- Registre cada valor de erro em um teste com jogadores. Um agrupamento centrado longe de zero é um desvio que você não removeu. Uma dispersão grande é o jogador, ou um relógio que avança em blocos.
