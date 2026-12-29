## Três perguntas que um mapa precisa responder

Quem chega primeiro, quem consegue ver quem e o que acontece quando pessoas de verdade jogam. As duas primeiras você mede sozinho, em caixas cinzas. A terceira precisa de partidas.

## Tempos de chegada

Pegue cada lugar pelo qual as equipes vão lutar: objetivos, portas, pontes, lugares altos. Para cada um, obtenha o ==comprimento do caminho== a partir dos dois spawns, ao longo da navigation mesh, e divida pela velocidade de corrida.

```python
for point in contested_points:
    a = path_length(attack_spawn, point) / run_speed
    d = path_length(defend_spawn, point) / run_speed
    print(point.name, f"attack {a:.1f} s  defend {d:.1f} s  defenders lead {a - d:+.1f} s")
```

Depois percorra cada rota você mesmo, com um cronômetro. O cálculo ignora pulos, escadas, habilidades de velocidade e tudo o mais que os jogadores usam para burlar o mapa.

Leia a tabela como a história de cada rodada. Um ponto que os defensores alcançam primeiro pode ser preparado e mantido. Um ponto que as duas equipes alcançam juntas vira uma briga. Um ponto que os atacantes alcançam primeiro obriga os defensores a atacá-lo de volta. Qualquer um desses pode estar certo, desde que você tenha escolhido de propósito.

A Splash Damage queria de 8 a 12 segundos entre nascer e chegar a um objetivo em Dirty Bomb. A 343 Industries manteve padrões para o tempo de um objetivo até o próximo em Halo, para dar ao jogador um respiro depois de morrer, sem fazê-lo caçar alguém para lutar. As duas são respostas para um mesmo jogo. Os mapas do Halo 4 cresceram porque todo mundo ali podia correr.

## Linhas de visão

Amostre os lugares onde um jogador pode ficar, na altura dos olhos, e lance um raio entre cada par.

```python
samples = points_on_navmesh(spacing=2.0, height=eye_height)
for a in samples:
    a.long_views = sum(1 for b in samples
                       if distance(a, b) > longest_intended_range and ray_is_clear(a, b))
```

Pinte o mapa por `long_views`. As células mais claras são os seus pontos de sniper, planejados ou não. Para cada um, decida quanto custa usá-lo: quão exposto fica quem atira, e se existe um caminho até ele que o adversário não consiga vigiar.

Os designers da Respawn acompanharam testes iniciais para ver a distância em que as pessoas paravam para atirar, e verificaram se os mirantes eram usados ou fortes demais. Isso pega o que o raycast não pega: uma vista que existe mas que ninguém usa, ou uma que todo mundo usa.

## Caminhos de entrada e de saída

Uma posição com uma única entrada pertence a quem a segura. Kynan Pearson, da 343, queria três entradas em qualquer área que uma equipe pudesse defender. Tão importante quanto isso é como os defensores se movem entre os objetivos. A primeira versão de Fracture da Riot deixava os defensores com um único caminho de rotação, passando pelo próprio spawn, e depois de plantada a bomba os atacantes muitas vezes conseguiam prendê-los ali. Acrescentar uma rotação mais segura foi o avanço.

## Partidas

Registre, para cada morte: onde estava a vítima, onde estava quem atirou, a arma, o tempo desde que cada um nasceu e qual lado venceu. Plote os lados separadamente. Num mapa espelhado, a diferença entre os dois gráficos é o que você deve olhar.

Números pequenos enganam. Uma célula com 20 mortes pode facilmente mostrar 15 ou 25 na semana seguinte sem nenhuma mudança, então espere por diferenças bem maiores do que isso antes de mover uma parede. Separe também por nível de habilidade: uma vista longa que os iniciantes nunca percebem pode decidir todas as partidas entre os experientes.

Assista às filmagens para achar os pontos que se destacam. Quando a Bungie viu mortes no Valhalla se concentrarem em uma base, a correção foi no terreno.

## Quando os dados discordam de você

Num estudo sobre fases de shooter para um jogador, Kenneth Hullett criou gargalos, arenas e outros padrões para produzir efeitos específicos e registrou o que os jogadores fizeram. Alguns fizeram o que se pretendia, outros não: gargalos feitos para aumentar a tensão não aumentaram. Escreva o que você espera que uma mudança faça antes de testá-la, para conseguir perceber a diferença.

## Casual e competitivo

A Hi-Rez colocou mapas de Paladins em caixa cinza numa fila de teste público. A conclusão de Andrew Yoder depois foi que o jogo competitivo pedia uma fórmula rígida, e que os mapas que quebravam essa fórmula eram gimmicks divertidos que fariam péssimos mapas competitivos. Yoder também achou que a equipe deixou para trás muitos jogadores não competitivos ao redesenhar para ganhar velocidade. Diga para qual público um mapa é antes de ajustá-lo.
