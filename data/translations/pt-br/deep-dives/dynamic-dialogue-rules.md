## Por que a cadeia de ifs deixa de funcionar

Um personagem recarrega a arma e diz alguma coisa. No começo é uma linha só:

```python
if event == "reload":
    play("cover_me")
```

Depois, um roteirista quer que isso dependa de quem está falando, em qual mapa você está, quão ferido ele está e se alguma coisa está atacando. Com 4 falantes, 6 mapas, 3 níveis de vida e perigo ou não perigo, um único evento já tem 4 × 6 × 3 × 2 = 144 situações. Ninguém escreve 144 linhas. Você escreve uma regra geral e alguns casos especiais, e em uma cadeia de `if` os casos especiais só funcionam se estiverem na ordem certa. Cada novo caso exige um programador para descobrir esse lugar.

Regras eliminam a ordem. Você escreve a linha geral uma vez, adiciona uma regra para cada situação que merece uma linha própria, e nunca edita as antigas.

## O sistema que a Valve descreveu

Elan Ruskin explicou o sistema na GDC 2012, em [AI-driven Dynamic Dialog through Fuzzy Pattern Matching](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf). Ele foi usado em The Orange Box, Left 4 Dead, Portal e Dota:

- Um fato é um nome e um valor: `health` 57, `map` swamp. Uma ==consulta== é uma lista de fatos sobre este momento: o evento, o falante, o que o falante lembra e o mundo.
- Uma regra é uma lista de testes e uma resposta. Todos os testes precisam passar. Um teste sobre um fato que a consulta não tem falha.
- O ==escore== de uma regra é o número de testes dela. Entre as regras que passam, vence a de maior escore, e os empates são decididos ao acaso.
- Uma regra pode gravar fatos de volta, no falante ou no mundo, com um tempo de expiração se você quiser.
- Uma regra pode enviar um ==desdobramento== a outro personagem, ou a todos ao alcance da voz, quando a linha termina.

É esse o desenho inteiro. Ruskin diz que os jogos Left 4 Dead tinham mais de dez mil linhas de diálogo.

## Um casador que você pode rodar

Esta é uma versão pequena em Python, que não precisa de outros pacotes. Cada teste é guardado como `low <= x <= high`, como a palestra recomenda. Igual, maior e menor usam a mesma comparação. Strings são convertidas em números antes.

```python
import math
import random
from collections import ChainMap, defaultdict

INF = math.inf
_symbols = {}


def sym(value):
    """Strings become numbers once, so every test is lo <= x <= hi."""
    if isinstance(value, str):
        return _symbols.setdefault(value, len(_symbols) + 1)
    return int(value)


def eq(v):
    return (sym(v), sym(v))


def at_least(v):
    return (v, INF)


def above(v):
    return (math.nextafter(v, INF), INF)


def below(v):
    return (-INF, math.nextafter(v, -INF))


class Rule:
    def __init__(self, name, who, concept, line, when=None,
                 writes=(), then=None, once=False):
        self.name, self.who, self.concept, self.line = name, who, concept, line
        self.tests = tuple((k, lo, hi) for k, (lo, hi) in (when or {}).items())
        self.writes = writes      # (scope, fact, value or function, seconds)
        self.then = then          # (listeners, concept), sent when the line ends
        self.once = once


class Matcher:
    def __init__(self, rules, known_facts):
        self.buckets = defaultdict(list)
        for rule in rules:
            for fact, _, _ in rule.tests:
                if fact not in known_facts:   # a typo would fail in silence
                    raise ValueError(f"{rule.name}: unknown fact {fact!r}")
            self.buckets[rule.who, rule.concept].append(rule)
        for bucket in self.buckets.values():
            bucket.sort(key=lambda r: -len(r.tests))

    def best(self, who, concept, facts):
        """Every rule of the highest passing score."""
        found = []
        for rule in self.buckets.get((who, concept), ()):
            if found and len(rule.tests) < len(found[0].tests):
                break                  # sorted: nothing below can win
            for fact, lo, hi in rule.tests:
                x = facts.get(fact)
                if x is None or not lo <= x <= hi:
                    break              # a missing fact rejects the rule
            else:
                found.append(rule)
        return found

    def why(self, who, concept, facts):
        """The first failed test of every candidate rule."""
        for rule in self.buckets.get((who, concept), ()):
            failed = next(((f, lo, hi) for f, lo, hi in rule.tests
                           if facts.get(f) is None or not lo <= facts[f] <= hi), None)
            if failed:
                fact, lo, hi = failed
                yield f"{rule.name}: {fact} is {facts.get(fact)}, needs {lo} to {hi}"
            else:
                yield f"{rule.name}: passes with {len(rule.tests)} tests"


# Every fact a rule may test, with its value before anything has happened.
DEFAULTS = {"map": 0, "area": 0, "survivors": 4, "health": 100, "in_danger": 0,
            "from": 0, "roll": 0, "barrels_seen": 0, "someone_talking": 0}

LINE_SECONDS = 2.0


class Scene:
    def __init__(self, matcher, cast, world, seed=1):
        self.matcher = matcher
        self.rng = random.Random(seed)
        self.now = 0.0
        self.world = {k: sym(v) for k, v in world.items()}
        self.world_memory = {}
        self.cast = {who: {k: sym(v) for k, v in f.items()} for who, f in cast.items()}
        self.memory = {who: {} for who in cast}
        self.expiry = []          # (time, table, fact)
        self.pending = []         # (time, listeners, concept, speaker)

    def facts(self, who, event):
        # Walk the sources in order instead of merging them into a new table.
        return ChainMap(event, self.memory[who], self.cast[who],
                        self.world_memory, self.world, DEFAULTS)

    def say(self, listeners, concept, **event):
        event = {k: sym(v) for k, v in event.items()}
        event["roll"] = self.rng.randrange(100)
        matches = [(rule, who) for who in listeners if who in self.cast
                   for rule in self.matcher.best(who, concept, self.facts(who, event))]
        if not matches:
            print(f"{self.now:5.1f}  ({concept}: nobody has a line)")
            return None
        top = max(len(rule.tests) for rule, _ in matches)
        rule, who = self.rng.choice([m for m in matches if len(m[0].tests) == top])
        print(f"{self.now:5.1f}  {who:6} {rule.line:44} [{rule.name}, {top}]")

        for scope, fact, value, seconds in rule.writes:
            table = self.memory[who] if scope == "me" else self.world_memory
            old = table.get(fact, DEFAULTS.get(fact, 0))
            table[fact] = value(old) if callable(value) else sym(value)
            if seconds:
                self.expiry.append((self.now + seconds, table, fact))
        if rule.once:
            self.matcher.buckets[rule.who, rule.concept].remove(rule)
        if rule.then:
            self.pending.append((self.now + LINE_SECONDS, *rule.then, who))
        return rule

    def advance(self, seconds):
        self.now += seconds
        for item in [e for e in self.expiry if e[0] <= self.now]:
            self.expiry.remove(item)
            item[1].pop(item[2], None)
        for item in [p for p in self.pending if p[0] <= self.now]:
            self.pending.remove(item)
            _, listeners, concept, speaker = item
            # Matched now, not when the first line started.
            self.say(listeners, concept, **{"from": speaker})


ALL = ("nick", "coach", "ellis")

RULES = [
    Rule("idle", "nick", "idle", "I hate this.",
         {"someone_talking": eq(0)}),
    Rule("idle_swamp", "nick", "idle", "This swamp is ruining my suit.",
         {"someone_talking": eq(0), "map": eq("swamp")}),
    Rule("idle_swamp_start", "nick", "idle", "Who parks a plane in a swamp?",
         {"someone_talking": eq(0), "map": eq("swamp"), "area": eq("start"),
          "survivors": at_least(3)},
         writes=[("world", "someone_talking", 1, 4.0)],
         then=(("ellis",), "swamp_talk"), once=True),

    Rule("ellis_swamp", "ellis", "swamp_talk", "I knew a guy who lived in one.",
         {"from": eq("nick"), "in_danger": eq(0)},
         then=(("nick",), "swamp_answer")),
    Rule("nick_answer", "nick", "swamp_answer", "Of course you did.",
         {"from": eq("ellis"), "in_danger": eq(0)}),

    Rule("barrel_first", "nick", "see_barrel", "Barrel. Stay away from it.",
         {"barrels_seen": eq(0)},
         writes=[("me", "barrels_seen", lambda n: n + 1, None)]),
    Rule("barrel_again", "nick", "see_barrel", "Another barrel.",
         {"barrels_seen": eq(1)},
         writes=[("me", "barrels_seen", lambda n: n + 1, None)]),
    Rule("barrel_fed_up", "nick", "see_barrel", "Who keeps leaving these here?",
         {"barrels_seen": at_least(2)}),

    Rule("ellis_hurt", "ellis", "ally_hurt", "Hang in there, man."),
    Rule("coach_hurt", "coach", "ally_hurt", "Come on, you got this.",
         {"health": above(50)}),
    Rule("coach_hurt_nick", "coach", "ally_hurt", "Up, Nick. That suit can wait.",
         {"health": above(50), "from": eq("nick"), "roll": below(30)}),
]


def demo():
    matcher = Matcher(RULES, DEFAULTS)
    cast = {"nick": {"health": 90}, "coach": {"health": 100}, "ellis": {"health": 80}}
    scene = Scene(matcher, cast, {"map": "swamp", "area": "start", "survivors": 3})

    print("-- the most specific rule wins, then the two talk")
    scene.say(("nick",), "idle")
    scene.advance(2.0)
    scene.advance(2.0)
    scene.advance(2.0)
    scene.say(("nick",), "idle")

    print("-- memory: the same event, three answers")
    for _ in range(3):
        scene.say(("nick",), "see_barrel")
        scene.advance(5.0)

    print("-- an open call: the best line among those nearby")
    scene.say(("coach", "ellis"), "ally_hurt", **{"from": "nick"})
    scene.cast["coach"]["health"] = 20
    scene.say(("coach", "ellis"), "ally_hurt", **{"from": "nick"})

    print("-- interrupted: Ellis is grabbed while Nick is still talking")
    matcher = Matcher(RULES, DEFAULTS)
    scene = Scene(matcher, cast, {"map": "swamp", "area": "start", "survivors": 3})
    scene.say(("nick",), "idle")
    scene.cast["ellis"]["in_danger"] = 1
    scene.advance(2.0)

    print("-- why did Ellis stay quiet?")
    for text in matcher.why("ellis", "swamp_talk",
                            scene.facts("ellis", {"from": sym("nick")})):
        print("      ", text)


if __name__ == "__main__":
    demo()
```

Salve como `barks.py` e rode `python barks.py`. Esta é a saída:

```
-- the most specific rule wins, then the two talk
  0.0  nick   Who parks a plane in a swamp?                [idle_swamp_start, 4]
  2.0  ellis  I knew a guy who lived in one.               [ellis_swamp, 2]
  4.0  nick   Of course you did.                           [nick_answer, 2]
  6.0  nick   This swamp is ruining my suit.               [idle_swamp, 2]
-- memory: the same event, three answers
  6.0  nick   Barrel. Stay away from it.                   [barrel_first, 1]
 11.0  nick   Another barrel.                              [barrel_again, 1]
 16.0  nick   Who keeps leaving these here?                [barrel_fed_up, 1]
-- an open call: the best line among those nearby
 21.0  coach  Come on, you got this.                       [coach_hurt, 1]
 21.0  ellis  Hang in there, man.                          [ellis_hurt, 0]
-- interrupted: Ellis is grabbed while Nick is still talking
  0.0  nick   Who parks a plane in a swamp?                [idle_swamp_start, 4]
  2.0  (swamp_talk: nobody has a line)
-- why did Ellis stay quiet?
       ellis_swamp: in_danger is 1, needs 0 to 0
```

As falas são inventadas para este exemplo. Os personagens tomam emprestados os nomes de Left 4 Dead 2.

## O que a saída mostra

Uma regra específica vence uma geral até ser usada. `idle_swamp_start` tem quatro testes e vence a primeira consulta. Ela está marcada como `once`, então na próxima vez a fala do pântano com dois testes é a melhor que sobra.

A memória é feita de fatos como qualquer outro. Três regras olham `barrels_seen`, e as duas primeiras somam a ele quando tocam. Nenhuma regra conhece as outras.

Uma chamada para todos cai para outra opção sozinha. Coach tem uma linha que exige que ele esteja saudável. Quando a vida dele cai para 20, essa linha falha, e Ellis responde no lugar, porque a fala dele não tem testes. No palestra, Coach também tem falas para companheiros específicos. Elas carregam um teste aleatório de 30%, para não serem ouvidas com frequência demais.

Uma interrupção não precisa de código extra. O desdobramento é casado quando a primeira fala termina, com os fatos daquele momento. Até lá, Ellis já foi agarrado. A resposta dele exige que `in_danger` seja 0, então a conversa para. Não existe um objeto de conversa para cancelar.

Você pode descobrir por que ninguém falou. `why` aponta o primeiro teste que cada regra falhou. Ruskin pede ferramentas de depuração que funcionem enquanto o jogo roda, e esta é a menor útil.

## Quanto custa

Medimos o casador acima em um Ryzen 7 5700X com Python 3.14. Um balde guarda as regras de um falante para um evento. O computador fazia outras coisas ao mesmo tempo, então cada linha mostra a faixa de algumas execuções:

| Consulta | Tempo |
| --- | --- |
| Um balde de 50 regras com 8 testes cada, nenhuma passando | 7 a 16 µs |
| O mesmo balde com as 50 passando, então todos os testes rodam | 32 a 41 µs |
| Todas as 10.000 regras sem baldes, nenhuma passando | 1,4 a 3,3 ms |

10.000 regras com 8 testes cada ocuparam 9 MB de memória como objetos Python, sem o texto e o áudio.

Os baldes importam mais que a linguagem. Procurar primeiro por `(who, concept)` pula quase todas as regras. Cada balde é ordenado por escore, então a busca pode parar no primeiro escore que passa. Ruskin relata que uma consulta leva menos de um microssegundo com cerca de 50 regras por balde e 8 testes por regra. Os slides não dizem qual hardware foi usado. Eles também desaconselham árvores de busca sobre os testes, que exigem mais código e, na experiência de Ruskin, não são mais rápidas.

## Onde falha

- Uma regra que nunca passa. Com um nome de fato escrito errado, a regra falha sempre, e nada avisa. Por isso o casador acima recusa nomes desconhecidos ao carregar. Um valor escrito errado (`"swmap"`) ainda passa, então registre as regras que nunca dispararam em um teste com jogadores.
- Testes extras que só aumentam o escore. A prioridade é o número de testes, então mais um teste sempre verdadeiro coloca uma regra acima dos vizinhos. Se os roteiristas começarem a fazer isso, dê a cada regra uma prioridade própria.
- `once` e jogos salvos. Aqui, uma regra usada é apagada do casador. Um jogo de verdade precisa salvar quais já sumiram, e apagá-las de novo ao carregar. Perto do fim dos slides, Ruskin acha desajeitado manter uma variável para cada linha, e gostaria que as respostas pudessem se remover sozinhas.
- Falantes que saem. Um desdobramento pode chegar a um personagem que morreu ou se afastou. O código pula nomes que não estão no elenco. O seu jogo também precisa checar a distância.
- Dois personagens falando ao mesmo tempo. `someone_talking` só para as regras que testam essa flag. Dê ao lado do áudio uma regra própria sobre o que pode se sobrepor, com prioridades.
- Texto dentro das regras. Guarde o ID da linha em vez da frase, porque traduções e arquivos de voz precisam de algo que não muda.
- Uma conversa que o jogador conduz. Ela tem escolhas e uma ordem, então é mais fácil de escrever e de ler como um roteiro de diálogo (veja a lição Dialogue scripting). Regras servem para falas que respondem ao jogo.
