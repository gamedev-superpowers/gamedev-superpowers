## Os esqueletos que ficaram mais burros

Uma mudança entra no ==Sea of Thieves==, e os esqueletos passam a esquecer você no momento em que algo bloqueia a visão deles. O programador os observou antes de enviar a mudança, num nível de teste aberto sem nada para se esconder atrás. Os testers também não viram nada estranho. Semanas depois, jogadores postam que os esqueletos parecem menos agressivos. Quando isso aparece, já há milhares de outras mudanças entre o bug e a sua causa.

Robert Masella conta essa história na [palestra da Rare na GDC 2019](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf). A primeira reação, "devíamos jogar com mais cuidado", não escala: cada mudança teria de ser jogada em cada lugar por alguém que se lembra de como era antes. Um teste lembra. Ele monta a situação, roda o jogo de verdade e verifica a única coisa que precisa continuar verdadeira.

## Escolha o menor teste que pode falhar

| Tamanho | O que monta | Bom para | Na Rare |
| --- | --- | --- | --- |
| ==Teste unitário== | Uma função ou uma classe | Somas de dano, regras de inventário, ida e volta de saves | Cerca de 0,1 s |
| Teste de ator | Poucos objetos do jogo, avançados pelo teste | Um esqueleto na sombra que muda de estado ao entrar na luz | Rodou o código com componentes reais, sem um mapa |
| ==Teste de integração== | Um mapa pequeno que joga uma funcionalidade | Andar até a roda, usá-la, o navio virando | Cerca de 20 s, em geral |

Faça a conta antes de escolher. A suíte do Sea of Thieves mostrada na palestra tinha 5.290 testes unitários e 1.260 de integração. Com os tempos acima, os testes unitários somam menos de 9 minutos de uma máquina, e os de integração, 7 horas. A Rare queria verificar uma mudança em menos de uma hora, e viu desenvolvedores esperando meio dia na fila quando os testes ficaram lentos. A resposta deles foi a linha do meio: testar o caminho principal de uma funcionalidade uma vez, num mapa, e testar as falhas e os casos de borda com testes de ator. Eles rodavam cerca de 12 testes de ator para cada teste de integração.

## Um jogo e os seus testes

Aqui está um platformer inteiro na forma mais simples que ainda tem um pulo, um buraco e uma janela de ==coyote time==, seguido dos seus testes. Salve como `jumptests.py` e rode `python jumptests.py`. Precisa de Python 3.7 ou mais recente, e nada mais.

```python
"""Um platformer pequeno e os seus testes. Rode: python jumptests.py"""
from dataclasses import dataclass, field

DT = 1 / 60  # passo fixo: as mesmas entradas dão a mesma execução em qualquer máquina


@dataclass
class Tuning:
    run_speed: float = 6.0    # m/s
    jump_speed: float = 9.0   # m/s
    gravity: float = 30.0     # m/s^2
    coyote: float = 0.10      # s depois de uma borda em que um pulo ainda conta


@dataclass
class Game:
    """Chão até x = 4, um buraco de 2 m, chão de novo a partir de x = 6."""
    tune: Tuning = field(default_factory=Tuning)
    x: float = 0.0
    y: float = 0.0
    vy: float = 0.0
    frame: int = 0
    air_time: float = 0.0
    jumped: bool = False
    was_down: bool = False
    held: set = field(default_factory=set)

    def floor_here(self):
        return self.x < 4.0 or self.x >= 6.0

    @property
    def grounded(self):
        return self.y == 0.0 and self.floor_here()

    @property
    def dead(self):
        return self.y < -3.0

    def step(self):
        old_x, old_y = self.x, self.y
        if "right" in self.held:
            self.x += self.tune.run_speed * DT
        down = "jump" in self.held
        can_jump = not self.jumped and (self.grounded or self.air_time <= self.tune.coyote)
        if down and not self.was_down and can_jump:
            self.vy, self.jumped = self.tune.jump_speed, True
        self.was_down = down
        if not self.grounded or self.vy > 0:
            self.vy -= self.tune.gravity * DT
            self.y += self.vy * DT
        if self.floor_here() and old_y >= 0.0 >= self.y:
            self.y, self.vy, self.jumped = 0.0, 0.0, False
        elif self.floor_here() and self.y < 0.0:
            self.x = old_x  # a parede do fundo do buraco
        self.air_time = 0.0 if self.grounded else self.air_time + DT
        self.frame += 1


# ---- ajudantes de teste -------------------------------------------------------

def run_until(game, done, timeout=600):
    """Avança até que done(game) seja verdadeiro. Nunca espere um tempo fixo."""
    for _ in range(timeout):
        if done(game):
            return
        game.step()
    raise AssertionError(f"timed out: frame {game.frame}, x {game.x:.2f}, y {game.y:.2f}")


def run_frames(game, count):
    for _ in range(count):
        game.step()


def landed_or_dead(game):
    return game.dead or (game.grounded and game.x >= 6.0)


def jump_late(tune, late):
    """Corre para a direita, sai da borda e aperta pulo `late` frames depois."""
    game = Game(tune)
    game.held = {"right"}
    run_until(game, lambda g: not g.grounded)
    run_frames(game, late)
    game.held = {"right", "jump"}
    run_until(game, landed_or_dead)
    return game


# ---- testes: cada um monta o seu próprio jogo --------------------------------

def test_jump_height_fits_the_level(tune):
    game, highest = Game(tune), 0.0
    game.held = {"jump"}
    game.step()
    while not game.grounded:
        highest = max(highest, game.y)
        game.step()
    # o desenho da fase promete bordas de até 1,2 m e paredes a partir de 1,5 m
    assert 1.2 <= highest <= 1.5, f"jump reaches {highest:.2f} m"


def test_press_just_after_the_ledge_still_jumps(tune):
    game = jump_late(tune, late=4)
    assert not game.dead, f"fell at x {game.x:.2f}"


def test_press_long_after_the_ledge_falls(tune):
    game = jump_late(tune, late=12)
    assert game.dead, "jumped from thin air"


def test_same_inputs_same_run(tune):
    def trace():
        game, seen = Game(tune), []
        # registrado como números de frame, não como tempos
        script = {0: {"right"}, 36: {"right", "jump"}, 40: {"right"}}
        for frame in range(120):
            game.held = script.get(frame, game.held)
            game.step()
            seen.append((game.x, game.y, game.vy))
        return seen
    assert trace() == trace()


TESTS = [value for name, value in list(globals().items()) if name.startswith("test_")]


def run_all(tune):
    failures = []
    for test in TESTS:
        try:
            test(tune)
        except AssertionError as error:
            failures.append(f"  FAIL {test.__name__}: {error}")
    return failures


if __name__ == "__main__":
    import sys
    failures = run_all(Tuning())
    print(f"shipping values: {len(TESTS) - len(failures)}/{len(TESTS)} pass", *failures, sep="\n")
    # quebre o jogo de propósito: cada mudança abaixo precisa ser notada
    for change in ({"coyote": 0.0}, {"coyote": 0.5}, {"jump_speed": 7.0}, {"jump_speed": 12.0}):
        caught = run_all(Tuning(**change))
        print(f"{change}:", *(caught or ["  NOT CAUGHT"]), sep="\n")
    sys.exit(1 if failures else 0)
```

Ele imprime:

```text
shipping values: 4/4 pass
{'coyote': 0.0}:
  FAIL test_press_just_after_the_ledge_still_jumps: fell at x 6.00
{'coyote': 0.5}:
  FAIL test_press_long_after_the_ledge_falls: jumped from thin air
{'jump_speed': 7.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 0.76 m
{'jump_speed': 12.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 2.30 m
```

A segunda metade dessa saída é a parte que as pessoas pulam. Um teste que nunca falhou não mostrou que consegue falhar. Quebre a regra, veja o teste certo ficar vermelho com uma mensagem em que dá para agir, e depois restaure. Quando você corrige um bug, rode primeiro o teste novo no código antigo.

## O que faz esses testes se sustentarem

**Eles verificam resultados.** "O jogador está vivo do outro lado" sobrevive a uma reescrita do código do pulo. "`air_time` vale 0.0667 no frame 44" não sobrevive. A palestra da Rare mostra a armadilha: um teste gira a roda de um navio e a verifica no mesmo frame; uma refatoração aplica a rotação um frame depois, e o teste falha embora a roda continue funcionando.

**O número de design fica escrito no teste.** `1.2 <= highest <= 1.5` vem do que as fases foram feitas para ser. Calcular a altura esperada a partir de `jump_speed` concordaria com qualquer valor que você digitasse, e não pegaria nada.

**Esperas terminam num evento.** `run_until` para assim que a coisa acontece e falha depois de um limite generoso. Uma espera fixa é curta demais numa máquina lenta, ou desperdiçada numa rápida. [Os testes do League of Legends, da Riot](https://www.riotgames.com/en/news/automated-testing-league-legends) tiraram todos os sleeps da biblioteca de testes depois que os primeiros faziam os testes depender do hardware.

**Tempo, sorte e entrada são fixos.** Um passo fixo, um gerador aleatório com seed e entradas guardadas como números de frame fazem uma falha acontecer de novo. [Retro City Rampage](https://www.gdcvault.com/play/1021826/Automated-Testing-and-Instant-Replays) se apoia nisso: entrada gravada e um motor determinístico deixam cada build jogar sozinha. Veja as lições sobre replay e determinismo para saber o que quebra isso.

**Cada teste cria o seu próprio mundo.** Estado compartilhado transforma uma falha em dez e faz os resultados dependerem da ordem. Cuidado com variáveis estáticas, singletons e arquivos de save deixados no disco.

## As mesmas ideias na sua engine

| Engine | Ferramentas | Rodar sem janela |
| --- | --- | --- |
| Unity | Test Framework: `[Test]`, `[UnityTest]`, `InputTestFixture` | `Unity.exe -runTests -batchmode -projectPath . -testPlatform PlayMode -testResults results.xml` |
| Unreal | Testes de automação, comandos latentes, atores de Functional Test | `UnrealEditor-Cmd.exe MyGame.uproject -ExecCmds="Automation RunTests MyGame; Quit" -unattended -nullrhi` |
| Godot | GUT, gdUnit4 ou uma cena de sonda | `godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit` |

Três armadilhas custam uma tarde cada uma. No Unity, adicionar `-quit` a uma execução de testes fecha o editor antes de os testes terminarem. No Godot, `Input.action_press` muda o que `Input.is_action_pressed` informa, mas não chama `_input`, então use `Input.parse_input_event` para código que escuta eventos. Sem renderização, como com `-nullrhi`, você não consegue testar o que aparece na tela.

A skill `game-verify` do plugin traz sondas para cada engine e para jogos web. Um jogo web pode expor o seu estado e uma função de passo numa build de desenvolvimento, e ser controlado pelo Playwright.

## Quando um teste falha aleatoriamente

Um ==teste instável== passa e falha com o mesmo código. Ele custa mais do que não ter teste, porque as pessoas aprendem que vermelho quer dizer "rode de novo", e a próxima falha de verdade recebe o mesmo tratamento.

O sistema de build da Rare rodava de novo um teste que falhava. Se falhasse outra vez, o build ficava vermelho. Um teste que continuava falhando ia para quarentena: ainda rodava, mas não bloqueava mais ninguém, e o autor era avisado. Se ninguém o consertasse a tempo, era apagado. [O conselho de Martin Fowler](https://martinfowler.com/articles/nonDeterminism.html) acrescenta um limite de quantos testes podem ficar em quarentena, para que ela não vire um lugar onde a cobertura morre.

Tentar de novo esconde um teste instável; não o conserta. Procure uma espera fixa, estado compartilhado, um relógio ou um número aleatório sem seed. Às vezes a culpa é do jogo: uma corrida que falha uma vez em trinta também vai falhar para um jogador em trinta.

## O que custa e o que não consegue fazer

O relato da Rare é franco sobre o preço. Testes levam tempo para escrever e infraestrutura para rodar. Eles desaceleram o trabalho enquanto você ainda procura o que é divertido, então a equipe protótipou em branches separados, sem eles. E uma suíte não vê uma animação ruim, um som abafado ou um pulo que está correto e é sem graça. Quem faz isso são as pessoas.

O retorno que eles relataram: o tempo para verificar um build caiu de 10 dias em Kinect Sports Rivals para um dia e meio em Sea of Thieves, e a equipe de teste em tempo integral foi de 50 para 17 pessoas. São dois jogos diferentes e uma forma de trabalho que mudou, então leia isso como o resultado de um estúdio, e não como promessa.

## Perguntas para depurar com

1. Seu teste passa sozinho e falha na execução completa. O que um teste anterior deixou para trás?
2. A suíte está verde e o pulo está quebrado no jogo real. Qual parte o teste pulou: o mapa de entrada, o passo da física, a fase real?
3. Você aumenta o timeout e o teste para de falhar. Era lento, ou às vezes o evento nunca acontecia?
4. Uma mudança em um número faz trinta testes falharem. Qual deles declara o que o design prometeu?
