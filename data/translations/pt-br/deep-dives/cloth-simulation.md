## Um quadrado pode perder metade da área

Faça um quadrado com quatro varetas de 20 cm e juntas soltas. Empurre a borda de cima de lado até que um canto feche em 30 graus. As quatro varetas continuam com 20 cm. A altura caiu para 10 cm, e a área caiu de 400 para 200 cm². Um solver que só mede as varetas não vê erro nenhum.

Uma diagonal cruza o quadrado em cerca de 28,3 cm. Com o canto fechado em 30 graus, a diagonal longa mede cerca de 38,6 cm. Agora o solver tem algo para corrigir.

Desligue as **Diagonal threads** na demo. Observe o losango amarelo sob o mesmo vento. O medidor continua medindo as diagonais mesmo quando o solver deixa de corrigi-las. Ligue-as de novo e compare os dois erros.

## Uma dobra pode manter todos os triângulos intactos

Imagine duas tiras de 20 cm unidas pelas pontas. As pontas externas ficam a 40 cm uma da outra quando estão planas. Dobre a junção em 90 graus e as pontas ficam a cerca de 28,3 cm. As duas tiras continuam com o comprimento original.

O banner usa esse atalho em cada par de bordas vizinhas, horizontais ou verticais. Uma tração fraca em direção ao vão reto resiste às dobras fortes. Ela quase não percebe um vinco raso. Uma curva de 10 graus encurta o vão de 40 cm em só 1,5 mm. Um solver que precisa de controle preciso perto do plano pode medir o ângulo entre as normais dos triângulos vizinhos.

## Tente uma projeção à mão

Suponha que uma linha deveria medir 20 cm, mas mede 24 cm agora. Duas pontas igualmente móveis se aproximam 2 cm cada uma. Prenda uma ponta e a ponta livre se move os 4 cm inteiros. Essa divisão usa ==massa inversa== como medida de mobilidade. Um ponto preso recebe zero.

Aqui está um experimento completo em Python 3. O ponto do meio age como dobradiça. Os dois primeiros elos são as tiras. O terceiro elo, opcional, liga as duas pontas externas. Observe o que muda depois de 20 passadas.

```python
from math import dist

def project(a, b, wa, wb, rest, strength):
    length = dist(a, b)
    if length == 0 or wa + wb == 0:
        return
    scale = strength * (length - rest) / (length * (wa + wb))
    for axis in range(3):
        shift = (b[axis] - a[axis]) * scale
        a[axis] += wa * shift
        b[axis] -= wb * shift

def fold(bend):
    a = [0., 0., 0.]
    b = [20., 0., 0.]
    c = [20., 0., 20.]
    for _ in range(20):
        if bend:
            project(a, c, 0, 1, 40, 0.22)
        project(a, b, 0, 1, 20, 1)
        project(b, c, 1, 1, 20, 1)
    assert a == [0., 0., 0.]
    return [round(dist(x, y), 2) for x, y in [(a, b), (b, c), (a, c)]]

print(fold(False))
print(fold(True))
```
```plain
Três pontos ligados por dois elos, como um pedaço de tecido dobrado em ângulo reto. Mostra que os elos entre vizinhos não impedem o tecido de dobrar.

1. Se um elo está comprido ou curto demais, mova as suas duas pontas até que o comprimento esteja certo. Um ponto preso não se move, então a outra ponta faz todo o trajeto.
2. A primeira rodada tem só os dois elos. O comprimento deles já está certo, então nada acontece e a dobra fica. As pontas externas estão a 28 uma da outra.
3. A segunda rodada acrescenta um terceiro elo fraco entre as pontas externas, que as quer a 40 de distância, ou seja, planas. Ele empurra a dobra para abrir, até 39.
```

Com dois elos, o vão fica em 28,28 cm. Com três, ele cresce para 38,64 cm. Veja o que aconteceu com a primeira tira. Ela cresceu para 20,2 cm. Corrigir a segunda tira move o ponto compartilhado e pode desfazer parte da primeira correção. É por isso que o solver revisita os mesmos elos. Um par colapsado precisa de tratamento especial num jogo, já que um vetor de comprimento zero não tem direção. Este experimento pula esse par.

## Contando o trabalho do banner

A demo guarda uma posição 3D atual e uma anterior para cada um dos 21 × 11 pontos. Numa implementação compacta, com floats de 32 bits, esses dois arrays sozinhos ocupariam 231 × 6 × 4 = 5.544 bytes. A demo no navegador usa objetos JavaScript, então a alocação real é maior.

| Tipo de elo | Quantidade | Função |
| --- | --- | --- |
| Horizontal e vertical | 20 × 11 + 21 × 10 = 430 | Limita o esticamento |
| Uma diagonal por célula | 20 × 10 = 200 | Resiste ao cisalhamento |
| Dois passos de distância | 19 × 11 + 21 × 9 = 398 | Resiste à flexão |

Com quatro passadas e 120 subpassos por segundo, a grade inteira visita 493.440 elos a cada segundo. Dobrar as passadas dobra esse trabalho, e pode deixar o tecido mais rígido, porque a mesma correção fracionária roda mais vezes. Compare as configurações com um número fixo de passadas, antes de tudo.

## Leia a vista lateral

Zere o vento e gire a vista para 75 graus. Os três pinos estão mais próximos do que a largura total do tecido, então a folha tem espaço para se juntar. Puxe a borda inferior em direção aos pinos e solte. Procure uma mudança no espaçamento das dobras enquanto você alterna a resistência à flexão.

O solver mede cada fio em 3D antes de desenhá-lo. Girar a câmera sozinho não muda o comprimento de um fio. Uma dobra também pode passar por outra dobra com um erro de comprimento muito pequeno. Impedir isso exige testes de autocolisão e correções de contato, que esta demo deixa de fora.
