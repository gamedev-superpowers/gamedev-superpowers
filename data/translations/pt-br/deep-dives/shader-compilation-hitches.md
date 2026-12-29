## O que a primeira bola de fogo precisa

O chefe levanta a mão. A animação roda suave até a primeira chama aparecer. Na conjuração seguinte, tudo roda no tempo certo. Um upload de textura também poderia causar isso. Capture a primeira conjuração com cache frio e procure uma espera na criação do pipeline. Depois repita a mesma conjuração com o cache já aquecido.

### Acompanhe um único draw

Um shader descreve parte do trabalho. O draw também precisa de um jeito de ler os vértices, de um formato de destino, de uma contagem de amostras e de regras para profundidade e blending. O Direct3D 12 agrupa essas e outras escolhas em um [objeto de estado do pipeline](https://learn.microsoft.com/en-us/windows/win32/direct3d12/managing-graphics-pipeline-state-in-direct3d-12). Um driver ainda pode precisar preparar código da GPU quando cria esse objeto, mesmo que você tenha enviado o bytecode do shader já compilado.

Suponha que a chama desenhe em outro formato de cor quando você ativa o HDR. O shader pode continuar o mesmo enquanto a descrição do pipeline muda. Aquecer a primeira descrição deixa uma falha possível na segunda. Um objeto de pipeline diferente não significa necessariamente recompilar todos os shaders.

### Conte as combinações que você realmente usa

Doze chaves liga/desliga independentes dão 2¹² combinações. Se cada combinação aparecer em quatro passadas com três escolhas de estado cada, são 49.152 combinações. Uma chama que nunca projeta sombra não precisa de nenhuma das variantes de sombra. Remova primeiro as combinações impossíveis. Meça um branch em tempo de execução antes de trocar uma escolha em tempo de compilação por ele. O shader mais geral pode custar mais para rodar.

Registre os estados usados por um trajeto pela fase, incluindo ataques raros, mudanças de qualidade e layouts de vértice alternativos. Envie as descrições junto com o jogo, para que ele prepare os pipelines certos para a configuração ativa. Trate qualquer cache específico de máquina como uma otimização. Teste o caminho em que ele não existe ou é incompatível.

### E quando falta no cache?

Um único fallback para todos os draws pode ser inválido. Um fallback que espera outro layout de vértice poderia ler os atributos errados. Um que escreve profundidade opaca poderia esconder o jogador atrás da chama. Prepare um fallback compatível para cada família suportada durante o carregamento. Se um ataque perigoso não tem substituto seguro, espere pelo pipeline real antes de começar o encontro.

```text
Carregamento
    Prepare os pipelines de fallback e peça os estados gravados.
    Espere que todo estado crítico fique pronto ou informe um erro de carregamento.

Desenho
    Procure a descrição completa do pipeline.
    Ready       Desenhe com esse pipeline.
    Missing     Marque como pendente e enfileire uma vez. Use um fallback compatível.
    Pending     Use o fallback de novo.
    Failed      Informe o erro uma vez e mantenha um substituto seguro.

Conclusão do worker
    Publique o pipeline pronto, ou a falha, para a thread de renderização.
```

Quando dois draws pedem o mesmo estado que falta, só uma requisição deve começar. Mantenha a descrição e os recursos dela vivos até o job terminar. Publique os resultados antes de lê-los, e libere os handles só quando a GPU tiver terminado de usá-los.

### Confira o que o jogador pagou

Compare o tempo de carregamento, os tempos de frame no primeiro uso e por quanto tempo um fallback fica visível. Na [validação de PSO da Unreal](https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine), uma requisição que faltou e uma requisição que terminou tarde demais pedem correções diferentes. Registre a combinação que faltou, ou agende a requisição atrasada mais cedo. Nos [monitores de pipeline da Godot](https://docs.godotengine.org/en/stable/tutorials/performance/pipeline_compilations.html), a especialização em segundo plano pode continuar enquanto um shader genérico desenha. Fique atento a compilações em tempo de draw.

Repita o mesmo encontro depois de mudar a qualidade. Confira o primeiro frame real do ataque. Esconder a chama enquanto a magia já causa dano melhoraria o gráfico de tempo à custa do jogador.
