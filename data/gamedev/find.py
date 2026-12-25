#!/usr/bin/env python3
"""Search the GameDev Superpowers lessons by symptom, technique or other name. Standard library only.

Usage (from the skill folder):
  python scripts/find.py "bullets pass through walls"
  python scripts/find.py "rough metal looks dark" --sources
  python scripts/find.py "pixel art shimmers" --engine godot --top 5
  python scripts/find.py "o pulo ta ruim" --json

On macOS and Linux the command is usually python3. English finds the most.

Each result names the lesson file, when not to use the technique, its levers and the signs of a
first-try version. Several lessons usually apply to one complaint.
"""
import argparse
import json
import math
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

INDEX_PATH = Path(__file__).resolve().parent.parent / "data" / "index.json"

STOPWORDS = set("""
a about after again all also always am an and any are as at be because been but by can cannot could did do does doing
done each even ever every everything for from get gets getting go goes going got had has have he her here him his how i
if in into is it its just kind like lot make makes making many me more most much my need no not of on one only or our
out over please really right she should so some still stuff than that the their them then there these they thing things
this those through to too two up us use very want was way we what when where which while who why will with would you your
don doesn didn isn aren won ll ve re im dont doesnt cant add game games feel feels look looks looking
""".split())

# Everyday words, and Portuguese, for the words the lessons use. A word counts once, however many it stands for.
SYNONYMS = {
    word: meant.split()
    for line in """
    ugly amateur = amateur messy cheap flat
    boring dull = flat monotonous repetitive
    pretty prettier beautiful nicer = appealing composition mood
    weak weightless = weight impact weightless
    floaty = floaty gravity arc
    slippery ice icy = slide friction acceleration
    unfair = unfair telegraph forgiveness
    laggy lag lags = lag latency stutter
    janky = jitter stutter snap
    stutter stutters choppy = stutter hitch jitter
    freeze freezes hang hangs = freeze hitch stall
    fps slow = slow performance budget
    see seen visible notice spot = readable visible silhouette
    walk walks walking run = walk move
    npc npcs = npc agent crowd
    zombie zombies = enemy crowd
    boss = boss enemy
    multiplayer online = multiplayer network
    tunnel tunnels = tunneling
    skating = slide foot
    desync = desync determinism
    laptop 144hz 60hz = refresh frame timestep
    chunks regions = chunk streaming
    quit quits finish finishes = finish quit
    sky sun = sky atmosphere
    night cycle = night sky
    menu screen = menu interface
    swing = swing attack
    sword punch = sword melee
    car cars = car vehicle
    save saves = save
    conversation conversations = dialogue
    words text = text
    phone = mobile phone
    picture = image
    shake shakes shaking = shake jitter
    animacao = animation
    agua = water
    arma armas = weapon
    arvore arvores = tree foliage
    atravessa atravessam atravessar = through tunneling
    bala balas tiro tiros = bullet projectile
    borda = edge ledge
    borrado borrada = blurry
    cai caem cair = fall
    camera = camera
    carregar carrega carregamento = load
    carro carros = car vehicle
    cenario = background environment
    chao = floor ground
    chefe = boss enemy
    colisao = collision
    combate luta = combat
    comeca comecar = start
    controle controles = controls input
    cor cores = color
    correr = run move
    dano = damage
    demora demorando = long slow
    forever = long slow
    dificil = hard difficulty
    escuro escura = dark
    facil = easy difficulty
    falsa falso = fake flat
    feio feia = amateur messy flat
    fase nivel fases = level
    fogo = fire
    fumaca = smoke
    golpe golpes = hit attack
    grama = grass
    impacto = impact
    inimigo inimigos = enemy
    injusto injusta = unfair
    jogador jogadores = player
    lento lenta = slow performance
    luz iluminacao = light
    mapa = map world
    memoria = memory
    menor = small
    morre morrer morte = death
    musica = music
    neve = snow
    nuvem nuvens = cloud
    parede paredes = wall
    pe pes = foot
    perdido perdidos = lost
    personagem personagens = character
    pisca piscando = flicker
    plataforma = platform
    pulo pular pula salto saltar = jump
    rapido = fast
    rede = network
    salvar = save
    sombra sombras = shadow
    som sons audio = sound audio
    tela = screen
    trava travando travar trava = freeze hitch stutter
    treme tremendo tremer = jitter shake
    vento = wind
    zumbi zumbis = enemy crowd
    """.strip().splitlines()
    for words, meant in [line.split(" = ")]
    for word in words.split()
}
PORTUGUESE = set("de do da dos das em na no nos nas os um uma que com por para ta esta estao quando muito muitos muita meu minha nao tem ele ela mais aparece aparecem anda jogo ruim".split())

# How much a word counts, by where it stands in a lesson.
FIELDS = {"name": 4.0, "terms": 3.0, "asks": 3.0, "body": 0.8}


def stem(word):
    for ending in ("ings", "ing", "edly", "ed", "ies", "es", "s", "ly"):
        if word.endswith(ending) and len(word) - len(ending) >= 3 and not word.endswith("ss"):
            word = word[: -len(ending)] + ("y" if ending == "ies" else "")
            break
    if len(word) > 3 and word[-1] == word[-2] and word[-1] not in "aeiosl":
        word = word[:-1]
    return word[:-1] if len(word) > 3 and word.endswith("e") else word


def words_of(text):
    plain = unicodedata.normalize("NFKD", text.lower().replace("\u2019", "'"))
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+", re.sub(r"'(s|t|re|ve|ll|m|d)\b", "", plain))


def tokenize(text):
    return [stem(word) for word in words_of(text) if word not in STOPWORDS and len(word) > 1]


def concepts(query):
    """The words of a query that say something, each with the other words it may stand for."""
    found = {}
    for word in words_of(query):
        if word in SYNONYMS or not (word in STOPWORDS or word in PORTUGUESE or len(word) < 2):
            forms = {stem(word): 1.0}
            for other in SYNONYMS.get(word, ()):
                forms.setdefault(stem(other), 0.8)
            found.setdefault(stem(word), forms)
    return list(found.values())


class Index:
    def __init__(self, entries, engine=None):
        self.entries = entries
        self.lessons = []
        for e in entries:
            lines = e.get("symptoms", []) + e.get("asks", [])
            body = [e.get("tagline", ""), e.get("avoid", ""), *e.get("levers", []), *e.get("tells", []), e.get("engines", {}).get(engine, "")]
            body += [f"{r['title']} {r.get('why', '')}" for r in e.get("refs", [])]
            fields = {
                "name": tokenize(e["slug"].replace("-", " ") + " " + e["name"]),
                "terms": tokenize(" ".join(e.get("terms", []))),
                "asks": tokenize(" ".join(lines)),
                "body": tokenize(" ".join(body)),
            }
            self.lessons.append(({name: Counter(tokens) for name, tokens in fields.items()}, [set(tokenize(line)) for line in lines]))
        self.sizes = {name: sum(f[name].total() for f, _ in self.lessons) / len(entries) or 1 for name in FIELDS}
        self.told = Counter(t for f, _ in self.lessons for t in set(f["name"]) | set(f["terms"]) | set(f["asks"]))
        self.seen = Counter(t for f, _ in self.lessons for t in set().union(*f.values()))

    def weight(self, token):
        """How telling a word is. A word that no lesson is about says little, however rare it is."""
        if not self.told[token]:
            return 1.2 if self.seen[token] else 3.0
        return min(math.log(len(self.entries) / self.told[token]), 4.5)

    def search(self, query, top=5):
        wanted = [(forms, max(self.weight(t) * (w if self.told[t] else 0.3) for t, w in forms.items())) for forms in concepts(query)]
        total = sum(weight for _, weight in wanted)
        plain = " ".join(words_of(query))
        results = []
        for entry, (fields, lines) in zip(self.entries, self.lessons):
            score = matched = 0.0
            held = []
            for forms, weight in wanted:
                best = 0.0
                for token, share in forms.items():
                    count = sum(boost * fields[name][token] / (0.4 + 0.6 * fields[name].total() / self.sizes[name])
                                for name, boost in FIELDS.items() if fields[name][token])
                    best = max(best, share * count / (count + 2.0))
                if best:
                    score += weight * best
                    matched += weight * min(1.0, best * 1.6)
                    held.append((forms, weight))
            if not score:
                continue
            # The whole complaint in one line of a lesson is worth more than its words spread over the page.
            line = max((sum(w for forms, w in held if forms.keys() & tokens) / (total + 0.25 * len(tokens)) for tokens in lines), default=0)
            score = score * (0.35 + 0.65 * matched / total) + 0.8 * total * line ** 2
            if f" {' '.join(words_of(entry['name']))} " in f" {plain} ":
                score += total
            if score >= 0.1 * total:  # less than that is one common word
                results.append((score, score / total, entry))
        results.sort(key=lambda r: (-r[0], r[2]["slug"]))
        return results[:top]


def search(query, entries, top=5, engine=None):
    """The closest lessons as (score, share of the question answered, lesson), best first."""
    return Index(entries, engine).search(query, top)


def covered(results):
    """Whether the best result is likely to be about the subject, and not only near it."""
    return bool(results) and results[0][1] >= 0.5


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query", help="Symptom, technique, or problem description")
    parser.add_argument("--top", type=int, default=5, help="Number of lessons to return (default 5)")
    parser.add_argument("--engine", choices=("unity", "unreal", "godot"), help="Include engine notes in ranking and output")
    parser.add_argument("--sources", action="store_true", help="Include primary sources and verified authoring-time facts")
    parser.add_argument("--json", action="store_true", help="Emit machine-readable JSON")
    args = parser.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    entries = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    results = search(args.query, entries, top=args.top, engine=args.engine)
    found = covered(results)

    if args.json:
        payload = [
            {
                "slug": e["slug"],
                "name": e["name"],
                "skill": e["skill"],
                "path": e["path"],
                "score": round(score, 3),
                "subject_covered": found,
                "symptoms": e.get("symptoms", [])[:3],
                "avoid": e.get("avoid", ""),
                **({"levers": e["levers"]} if e.get("levers") else {}),
                **({"tells": e["tells"]} if e.get("tells") else {}),
                **({"engine_note": e.get("engines", {}).get(args.engine, "")} if args.engine else {}),
                **({"refs": e.get("refs", [])[:3]} if args.sources else {}),
            }
            for score, _, e in results
        ]
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return

    if not results:
        print("No lesson matches. Search again in English, in the field's words. If that finds nothing, research the subject itself (research.md).")
        return

    if found:
        print("Closest lessons. Is one of these names the thing you are building or fixing? If not, there is no lesson on it: "
              "use these for parts of the job, and research the subject itself first (research.md).")
    else:
        print("PROBABLY NO LESSON ON THIS. Try once more in English, in the field's words. If the names below are still about other things, "
              "open a source on how a shipped game built it before you write code (research.md). They may help with parts of the job.")
    for rank, (score, _, e) in enumerate(results, 1):
        print(f"{rank}. {e['name']}: {e['path']} [score {score:.2f}]")
        if e.get("symptoms"):
            print(f"   Symptoms: {'; '.join(e['symptoms'][:3])}")
        if e.get("avoid"):
            print(f"   Not when: {e['avoid']}")
        if e.get("levers"):
            print(f"   Levers: {'; '.join(lever.split(':')[0] for lever in e['levers'])}")
        if e.get("tells"):
            print(f"   First-try signs: {' | '.join(e['tells'])}")
        if args.engine and e.get("engines", {}).get(args.engine):
            print(f"   {args.engine.capitalize()}: {e['engines'][args.engine]}")
        if args.sources and e.get("refs"):
            for ref in e["refs"][:2]:
                details = ", ".join(str(ref[k]) for k in ("by", "year") if ref.get(k))
                print(f"   Source: {ref['title']} ({details}): {ref['url']}")
                for fact in ref.get("facts", []):
                    print(f"     Verified fact: {fact}")
    print("Several of these can apply to one complaint. Open the page for what you will build.")


if __name__ == "__main__":
    main()
