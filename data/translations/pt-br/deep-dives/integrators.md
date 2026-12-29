## Por que a ordem de duas linhas importa

No início de um passo, o motor sabe onde um corpo está (`x`) e com que velocidade ele se move (`v`). Ele precisa calcular os dois de novo para um instante curto `h` depois.

O jeito óbvio é mover o corpo com a velocidade que ele tem, e depois mudar a velocidade com a força. Isso é o ==Euler explícito==, também chamado de Euler progressivo:

```cpp
// Explicit Euler: unstable at every step size on an undamped spring or an orbit
x += v * h;
v += a(x) * h;
```

Aqui `a(x)` é a aceleração na posição `x`. Teste isso em uma mola sem atrito, que puxa mais forte quanto mais longe o corpo está do meio: `a = -ω² * x`. O número `ω` diz com que rapidez a mola oscila. A energia é a do movimento mais a guardada na mola, `E = ½v² + ½ω²x²`. Coloque as duas linhas de código nessa fórmula, e você obtém a energia depois de um passo (`n` é o passo antigo, `n+1` o novo):

```text
x_{n+1} = x_n + v_n * h
v_{n+1} = v_n - ω² * x_n * h

E_{n+1} = 0.5 * (v_n - ω² x_n h)² + 0.5 * ω² * (x_n + v_n h)²
        = (1 + ω² h²) * E_n
```

O fator `1 + ω²h²` é maior que 1 para qualquer tamanho de passo. Então o Euler explícito acrescenta energia a cada mola, pêndulo e órbita, em cada passo.

Pegue uma mola que oscila uma vez por segundo (`ω = 2π ≈ 6,283`) com 60 passos por segundo (`h = 1/60`):

- Cada passo multiplica a energia por `1 + (2π / 60)² ≈ 1,010966`, o que acrescenta 1,1%.
- Depois de 10 segundos, ou 600 passos, isso dá `1,010966⁶⁰⁰ ≈ 695` vezes a energia do início.

Agora troque as duas linhas. A velocidade muda primeiro, e o corpo se move com a nova. Isso é o ==Euler semi-implícito==, também chamado de Euler simplético:

```cpp
// Semi-implicit (symplectic) Euler: what Box2D, PhysX, Bullet and Jolt use
v += a(x) * h;   // 1. new velocity
x += v * h;      // 2. move with the new velocity
```

Ele exige o mesmo trabalho e a mesma memória. Agora a energia sobe e desce um pouco dentro de cada oscilação e sempre volta. Métodos que mantêm a energia perto do valor verdadeiro dessa forma são chamados ==simpléticos==. Este só faz isso enquanto `ω * h` fica abaixo de 2, o que dá cerca de três passos por oscilação. Com uma mola mais rígida ou um passo mais longo, ele também explode.

---

## Quatro integradores lado a lado

O código que avança um corpo em um passo é chamado de integrador. Abaixo estão os dois de cima e mais dois que cometem erros menores:

- O Velocity Verlet também usa a aceleração para mover o corpo, e depois muda a velocidade com a média da aceleração antiga e da nova.
- O RK4, abreviação de Runge-Kutta de quarta ordem, calcula a velocidade e a aceleração quatro vezes dentro do passo e mistura os resultados.

O `O(...)` nos comentários diz como o erro diminui com o passo. Com `O(h)`, metade do passo deixa metade do erro. Com `O(h²)` deixa um quarto, e com `O(h⁴)` um dezesseis avos.

```cpp
struct Body { float x, v, a; };

// 1. Explicit Euler: O(h), adds energy in every step, so do not use it for physics
void stepExplicitEuler(Body& b, float h, auto accel) {
    float a = accel(b.x);
    b.x += b.v * h;
    b.v += a * h;
}

// 2. Semi-implicit (Symplectic) Euler: O(h), symplectic, 1 force eval/step
void stepSemiImplicitEuler(Body& b, float h, auto accel) {
    b.v += accel(b.x) * h;
    b.x += b.v * h;
}

// 3. Velocity Verlet: O(h²), symplectic, 1 force eval/step (reuses previous a)
void stepVelocityVerlet(Body& b, float h, auto accel) {
    b.x += b.v * h + 0.5f * b.a * h * h;
    float aNew = accel(b.x);
    b.v += 0.5f * (b.a + aNew) * h;
    b.a = aNew;
}

// 4. RK4: O(h⁴), 4 force evals/step, not symplectic (loses energy at large h)
void stepRK4(Body& b, float h, auto accel) {
    float k1x = b.v,                 k1v = accel(b.x);
    float k2x = b.v + 0.5f * h * k1v, k2v = accel(b.x + 0.5f * h * k1x);
    float k3x = b.v + 0.5f * h * k2v, k3v = accel(b.x + 0.5f * h * k2x);
    float k4x = b.v + h * k3v,        k4v = accel(b.x + h * k3x);
    b.x += (h / 6.0f) * (k1x + 2.0f * k2x + 2.0f * k3x + k4x);
    b.v += (h / 6.0f) * (k1v + 2.0f * k2v + 2.0f * k3v + k4v);
}
```
```plain
Quatro maneiras de avançar um objeto em um passo de tempo.

1. Ande com a velocidade antiga, depois atualize a velocidade. O objeto ganha um pouco de energia em cada passo, então uma mola oscila cada vez mais longe.
2. Atualize a velocidade primeiro, depois ande com a nova velocidade. É o mesmo trabalho, mas a energia fica dentro de limites.
3. Ande com a velocidade e metade da aceleração. Depois atualize a velocidade com a média da força antiga e da nova. É mais exato, pelo mesmo custo.
4. Olhe a força em quatro pontos ao longo do passo, e tire uma média ponderada. É muito exato, mas custa quatro vezes o trabalho, e passos longos ainda perdem alguma energia.
```

| Integrador | Erro | Cálculos de força por passo | Energia de uma mola sem atrito (10 s a 60 Hz) | Melhor para |
| --- | --- | --- | --- | --- |
| Euler explícito | `O(h)` | 1 | Cerca de 695 vezes o início | Nunca use em física |
| Euler semi-implícito | `O(h)` | 1 | Sobe e desce cerca de 5%, sem deriva | Motores de corpos rígidos, controladores de personagem |
| Velocity Verlet | `O(h²)` | 1 | Sobe e desce até 0,3% | Órbitas, tecido, corda, brinquedos de partículas |
| RK4 | `O(h⁴)` | 4 | Cai um pouco quando os passos são longos | Trajetórias suaves sem contatos, como aeronaves e naves espaciais |

---

## Por que motores de física não usam RK4

No papel, o RK4 é o melhor dos quatro, porque seu erro ao longo de uma execução inteira diminui com `h⁴`. Em um motor de jogo quase sempre é a escolha errada, por três motivos:

1. Os contatos são súbitos. O RK4 espera forças que mudam suavemente durante o passo. Quando um corpo bate numa parede no meio dele, o motor teria de voltar atrás, ou procurar colisões nos quatro cálculos.
2. Ele precisa das forças quatro vezes por passo, e isso inclui a busca de contatos. Com o mesmo trabalho, o Euler semi-implícito pode dar quatro passos menores. Eles também melhoram os testes de colisão e as restrições.
3. Jogos precisam de estabilidade mais do que de precisão. Ninguém percebe uma caixa que tomba 0,2% fora da trajetória. Todo mundo percebe um ragdoll que explode.

> [!TIP] Tente passos mais curtos antes de outro integrador
> Uma mola rígida ou uma suspensão fica instável quando `ω * h` chega a 2. Não troque para RK4. Corte `h` pela metade com subpassos, ou use um solver implícito de mola. Passos mais curtos ajudam o integrador, o solver de colisão e o de restrições ao mesmo tempo.

---

## Erros comuns

- Esconder o Euler explícito atrás de um arrasto. Com `v *= 0.99` em cada passo, a mola acima termina com 1,6 vez a energia depois de 10 segundos a 60 Hz, quando antes ficava com 695 vezes. A 30 Hz, o mesmo arrasto funciona só metade das vezes, e a mola termina cerca de 18.700 vezes forte demais. Troque as duas linhas.
- Usar um passo que muda de tamanho. Um quadro lento pode levar `ω * dt` a 2 ou mais, e aí o Euler semi-implícito também explode. Use com um passo de tempo fixo.
- Verificar a energia em um único instante. Com o Euler semi-implícito ela muda dentro de cada oscilação: está certa nas pontas e no meio, e mais errada no ponto a meio caminho entre eles. Compare em oscilações inteiras.
- Mover de fora um corpo Verlet clássico. Esse método (`x_new = 2*x - x_old + a*h*h`) não guarda velocidade. A velocidade fica escondida na diferença `x - x_old`, então, se você muda `x` e deixa `x_old` como estava, o corpo ganha uma velocidade nova também.
