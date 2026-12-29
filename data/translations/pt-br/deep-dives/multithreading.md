## Quando um worker faz o frame esperar

Suponha que cada peixe de um cardume vire na direção dos vizinhos. Você manda a atualização para um worker e logo em seguida pede os novos transforms. A thread principal parece ociosa, mas o jogador continua esperando por todos os peixes. A medida útil é o tempo até você poder mostrar um tick completo.

### Ache a dependência

Desenhe uma seta de cada pedaço de trabalho até o próximo que precisa do seu resultado. A cadeia mais longa é o ==caminho crítico==. Se cada peixe precisa de um mapa pronto dos peixes próximos, construa esse mapa primeiro. Se um menu lê só a pontuação do tick anterior, você pode prepará-lo enquanto os peixes se movem.

Uma grade pode economizar mais tempo do que mais um worker. Conte os pares candidatos antes de dividir o laço. Uma varredura completa de todos os outros peixes custa N × (N − 1) verificações para N peixes. Uma [partição espacial](https://gameprogrammingpatterns.com/spatial-partition.html) reduz a busca, embora um cardume espremido numa única célula ainda possa ser caro.

### Faça o tick independente da agenda

Mantenha dois arrays. Cada job lê as posições antigas. Cada job escreve numa faixa separada das novas posições. Com 130 peixes e lotes de 64, as faixas são [0, 64), [64, 128) e [128, 130). A última faixa é curta. A conclusão dela não diz nada sobre as outras duas.

```text
grid = buildGrid(current)
group = pool.newGroup()
for begin in range(0, count, batchSize):
    end = min(begin + batchSize, count)
    group.submit(moveRange, begin, end, current, grid, next)

prepareMenuFromLastScore()
group.join()
swap(current, next)
applyTransforms(current)
```

Mantenha a grade e a entrada sem mudança até o join. Pré-aloque a saída para que nenhum job faça o armazenamento subjacente se mover ao crescer o array. Quando peixes nascem ou morrem, guarde esses pedidos à parte e aplique-os numa fronteira de tick. Use IDs estáveis e uma ordem de vizinhos consistente se precisar de um replay reproduzível. Somar números de ponto flutuante em ordens diferentes pode mudar os últimos bits.

### Procure a cauda longa

O [sistema de jobs da Unity](https://docs.unity3d.com/6000.0/Documentation/Manual/job-system-overview.html) pode mandar trabalho enfileirado para um worker ocioso. Ele não consegue dividir um lote que outro worker já está executando. Se todas as células lotadas caem num único lote, os outros workers podem terminar cedo. Tente lotes menores. Se o trace se enche de trabalho de despacho, tente lotes maiores.

Escritas separadas ainda podem disputar a mesma linha de cache. Um array compartilhado de contadores que cada worker atualiza a cada peixe é um bom lugar para procurar um **falso compartilhamento**. Experimente acumular uma contagem local e escrevê-la uma vez no fim do lote.

Um pool de tamanho fixo também pode travar por completo. Imagine que todo worker esteja rodando uma tarefa-pai que espera por uma tarefa-filha na mesma fila. Nenhum worker fica livre para pegar a filha. Expresse o trabalho seguinte como uma tarefa dependente, onde o agendador suportar isso, como no [Tasks System da Unreal](https://dev.epicgames.com/documentation/en-us/unreal-engine/tasks-systems-in-unreal-engine). Faça o join a partir de um ponto onde os workers ainda possam progredir.

### Verifique o resultado antes do ganho de velocidade

Rode as mesmas entradas com um laço serial, com um worker e com vários workers. Compare cada tick concluído pelo ID do peixe. Atrase de propósito o primeiro lote. O renderer nunca pode ver uma mistura de posições antigas e novas.

Depois meça o tempo do despacho até o primeiro consumidor, a espera no join e a idade do estado que está na tela. Se uma seção serial inevitável ocupa 20% de uma atualização de 16 ms, essa seção sozinha leva 3,2 ms. Mesmo um trabalho paralelo de custo zero deixaria um ganho de cinco vezes como teto. Isso é a lei de Amdahl. Use a fração serial medida no seu jogo para decidir se vale outra rodada de divisão.
