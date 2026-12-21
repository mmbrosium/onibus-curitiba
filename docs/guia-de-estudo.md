# Guia de estudo: o código do Ônibus Curitiba

Objetivo: conseguir explicar o projeto numa entrevista técnica sem consultar nada e
mudar alguma coisa na frente de alguém. Leia na ordem. Cada parte tem **o que é**,
**onde está**, **como explicar em voz alta** e um **exercício**. Faça os exercícios
num branch seu, com `python3 -m http.server` na raiz e `node testes/roteador.js`.

> Escrito para a v0.17. Desde a v0.19 o `rel()` também usa o GPS histórico (`usaTemposGPS`) pra distribuir o tempo entre os pontos da tabela; o resto da lógica é o mesmo. Os números de linha podem andar um pouco a cada versão: procure pelo nome da função.

Tempo estimado: 6 a 10 horas, em 4 ou 5 sentadas.

---

## Parte 0 — O mapa do projeto (30 min)

```
extrator/extrair_rede.py   Python: lê o GTFS completo e gera os JSON enxutos
dados/rede.json            paradas, estações, linhas, padrões e o modelo de tempo
dados/horarios_*.json      horários de partida por tipo de dia
dados/tracados/<linha>.json desenho de cada linha (carregado só quando aparece)
js/roteador.js             o cérebro: RAPTOR, custo, selos, ponto de encontro (~570 linhas)
js/app.js                  a interface: telas, mapa, busca, guia ao vivo, PIX (~1.700 linhas)
sw.js                      service worker: instalar e funcionar offline
testes/roteador.js         roda o roteador no Node, sem navegador
.github/workflows/atualizar-dados.yml  robô que atualiza os dados 2x por semana
```

**Frase pra decorar:** "Os dados ficam separados do código. Um extrator em Python roda
fora do celular e reduz o GTFS a JSON. O app só lê esses arquivos e calcula a rota no
próprio navegador, sem servidor."

**Exercício:** rode `node testes/roteador.js` e leia a saída. Cada linha é uma opção de
rota. Explique pra si mesmo o que é cada pedaço (`a pé 4 › [203 ...] › ...`).

---

## Parte 1 — O dado: GTFS e a descoberta dos pontos de regulação (1 h)

**O que é GTFS.** É o formato padrão de horário de transporte (criado pelo Google). São
arquivos CSV: `stops.txt` (paradas), `routes.txt` (linhas), `trips.txt` (viagens),
`stop_times.txt` (horário de cada viagem em cada parada), `shapes.txt` (desenho),
`calendar.txt` (dias de operação).

**O problema do GTFS da URBS.** Ele não traz o horário em todas as paradas, só nos
**pontos de regulação** (terminais e algumas estações), e cada ponto de regulação vira
uma "viagem" separada. Leia a explicação no topo de `extrator/extrair_rede.py` (linhas
1–30).

**A solução (o "modelo de tempo").**
- Linhas com 2+ pontos de regulação no mesmo sentido (ex.: 203) dão o **tempo de tabela
  entre esses pontos, hora a hora**.
- Entre os pontos, ou em linha com um ponto só, o tempo é **interpolado pela distância no
  traçado**, usando a velocidade medida da própria tabela pra aquela categoria e hora.
- Por isso o app marca com `~` o horário estimado.

**Onde ver no código:** `extrator/extrair_rede.py`, funções `pares_tempo` (mede o tempo
entre dois pontos), `preenche_horas` (completa as horas sem medição) e o trecho que
calcula `vel_padrao` (velocidade por categoria e hora).

**Como explicar:** "O feed oficial não diz o horário em cada parada. Eu descobri que cada
ponto de regulação vinha como uma viagem própria, e usei isso pra medir o tempo real de
tabela entre terminais. No resto, interpolo pela distância com a velocidade medida da
própria URBS, por tipo de linha e hora do dia."

**Exercício:** abra `dados/rede.json` com Python e imprima `meta`, `len(linhas)`,
`len(paradas['id'])` e um padrão qualquer (`padroes[0]`). Descubra o que são os campos
`s` (sequência de paradas), `d` (distância acumulada) e `a` (âncoras = pontos de
regulação com o tempo por hora).

---

## Parte 2 — A rede na memória (1 h)

Arquivo: `js/roteador.js`, classe `Rede`, `constructor` (linha 45).

Três estruturas, e você precisa saber o porquê de cada uma:

1. **`passa[parada]`** = lista de `[padrão, posição]` que passam naquela parada.
   Serve pra, a partir de uma parada, achar rápido todas as linhas que saem dela.
2. **Grade espacial** (`grade`, células de ~250 m). Em vez de comparar a distância com
   as 7.248 paradas, olho só as células vizinhas. Função `perto()` (linha 83).
   *Isso é um índice espacial simples.* Palavra-chave pra entrevista: "spatial hashing".
3. **`transf[parada]`** = baldeações possíveis: outra parada a até 400 m a pé, ou a mesma
   estação (integração: 3 min em terminal, 2 min em tubo).

Distância: fórmula de **Haversine** (`hav`), distância em linha reta na esfera.
Caminhada = linha reta × 1,3 (`SINUOSO`), a 80 m/min.

**Como explicar:** "Pré-calculo na carga quem passa em cada parada, um índice espacial
pra buscar paradas próximas e as baldeações a pé. Assim a busca não percorre a rede
inteira toda vez."

**Exercício:** mude `TRANSF_MAX` de 400 pra 200, rode o teste e veja quais rotas somem.
Explique por quê.

---

## Parte 3 — O RAPTOR (2 h, a parte mais importante)

Arquivo: `js/roteador.js`, método `raptor` (linha 158).

**A ideia em uma frase:** a rodada *k* calcula a melhor chegada em cada parada usando
**até *k* ônibus**.

Passo a passo:
1. **Rodada 0:** as paradas perto da origem recebem `t0 + tempo a pé` (`acesso`).
2. **Rodada k:**
   - Pega as paradas que **melhoraram** na rodada anterior (`marcados`).
   - Pra cada padrão (linha+sentido) que passa nelas, percorre o padrão **uma vez**, da
     primeira parada marcada em diante (`fila`).
   - Ao longo do percurso, "embarca" na primeira viagem possível (`proxViagem`, busca
     binária nos horários) e vai anotando a hora de chegada nas paradas seguintes.
     Se chegar antes do que já se conhecia, atualiza (`tau[k][s]`) e guarda de onde veio
     (`par[k][s]`), pra reconstruir a rota depois.
   - Depois faz as **baldeações a pé** a partir das paradas que melhoraram.
3. Ao fim de cada rodada, vê se o destino melhorou. Se sim, guarda a jornada
   (`_monta`, que anda de trás pra frente pelos `par`).
4. Para quando nada melhora ou chega no limite (3 ônibus).

**Detalhes que mostram que você entendeu:**
- `star[s]` é a melhor chegada em `s` em qualquer rodada. Serve de poda: não adianta
  marcar uma chegada pior do que uma que já existe.
- `melhorDestino` também poda: nada que chegue depois do melhor destino interessa.
- Cada rodada devolve uma rota com **um ônibus a mais**. Por isso o RAPTOR dá
  naturalmente o conjunto "mais rápido com 1 ônibus, com 2, com 3" (fronteira de Pareto
  entre tempo e número de baldeações).
- Por que não Dijkstra? Dijkstra trabalha num grafo de nós e arestas; horário de
  transporte vira um grafo enorme (cada partida é uma aresta). O RAPTOR trabalha direto
  nas rotas e horários, em rodadas, e é mais simples e rápido pra esse problema.

**Como explicar:** "É o RAPTOR, um algoritmo da Microsoft Research pra transporte
público. Funciona em rodadas: a rodada k acha a melhor chegada em cada parada usando até
k ônibus. Em cada rodada eu varro só as linhas que passam nas paradas que melhoraram, e
uso podas pra não processar chegadas piores do que as já conhecidas."

**Exercícios:**
1. Mude `maxOnibus` pra 1 no teste. O que acontece com as rotas Bacacheri → Portão?
2. Coloque um `console.log(k, marcados.size)` no início de cada rodada e veja quantas
   paradas melhoram por rodada.
3. Desenhe no papel um exemplo com 4 paradas e 2 linhas e simule as rodadas à mão.
   **Esse é o exercício mais valioso do guia.**

Leitura: procure "Round-Based Public Transit Routing" (Delling, Pajor, Werneck, 2012).
Leia só a introdução e a seção do algoritmo básico.

---

## Parte 4 — Do resultado do RAPTOR à lista de opções (1 h)

Arquivo: `planejar` (linha 288), `_resumo` (linha 517), `_selos` (linha 384).

1. **Vários raios de caminhada.** Roda o RAPTOR com raios de 300 m a 1,5 km
   (`RAIOS_BUSCA`). Raio pequeno = "ônibus na porta"; raio grande = "ando até o terminal".
2. **Custo generalizado** (`_resumo`):
   `custo = duração + (peso_andar − 1) × minutos_a_pé + baldeações × penalidade + 0,15 × espera_pra_sair`.
   Minuto andando pesa mais que minuto sentado; baldeação na rua pesa mais que no
   terminal. O perfil (menos caminhada, mais rápido, menos baldeações) só muda os pesos.
3. **Tira as dominadas:** se uma opção é pior em tudo (chega depois, anda mais, mais
   ônibus, sai antes), ela sai.
4. **Agrupa pela combinação de linhas** (não mostra 3 vezes "203 > 216" em horários
   diferentes; as outras viram "também dá saindo às...").
5. **Selos** (`_selos`): marca a mais rápida, a de menos caminhada e a de menos
   baldeações, e garante que elas entrem na lista.
6. **Uma passagem ou duas:** integrada se toda troca acontece dentro de terminal/tubo.

**Como explicar:** "O RAPTOR me dá as rotas ótimas por número de ônibus. Por cima,
calculo um custo que pesa caminhada e baldeação, removo as opções dominadas e garanto
que a mais rápida e a de menos caminhada sempre apareçam."

**Exercício:** mude o peso `andar` do perfil `menos_caminhada` de 2.2 pra 1.0 e veja se a
ordem das opções muda no teste.

---

## Parte 5 — Ponto de encontro (40 min)

Arquivo: `alcance` (linha 449) e `encontro` (linha 459).

- `alcance` roda o RAPTOR **sem destino** a partir de uma pessoa e guarda a melhor
  chegada em **todas** as paradas (`_star`).
- `encontro` faz isso pra cada pessoa e, pra cada parada, calcula a **pior** viagem do
  grupo e a soma. Ordena por pior viagem (minimizar o máximo = "minimax", justiça), com
  estação ganhando de ponto de rua no empate, e descarta pontos a menos de 900 m de um já
  escolhido.

**Como explicar:** "Rodo o roteador a partir de cada pessoa sem destino, cruzo as
chegadas e escolho a parada que minimiza a viagem mais longa do grupo. É um critério
minimax: ninguém atravessa a cidade sozinho."

**Exercício:** troque o critério pra minimizar a **soma** em vez da pior viagem e compare
os pontos no teste. Saiba explicar por que a soma pode ser injusta (um amigo perto e um
muito longe).

---

## Parte 6 — PWA e offline (40 min)

Arquivo: `sw.js`.

- **Service worker** = script que fica entre o app e a rede.
- Na instalação, baixa a "casca" (HTML, CSS, JS, Leaflet, ícones) e os dados principais.
- **Casca: "guardado primeiro"** (cache-first com atualização por trás): abre na hora.
- **Dados: "rede primeiro" com limite de 4 s** (network-first com timeout): pega o GTFS
  novo quando há internet, e usa a cópia se a rede estiver fora ou lenta.
- `VERSAO` muda a cada versão; o `activate` apaga os caches antigos.

**Pergunta clássica:** "Por que estratégias diferentes?" Resposta: a casca muda pouco e
precisa abrir rápido; os horários mudam toda semana e precisam estar certos.

**Exercício:** no Chrome, DevTools > Application > Service Workers, marque "Offline" e
recarregue o app. Veja de onde vem cada arquivo na aba Network.

---

## Parte 7 — Automação (30 min)

Arquivo: `.github/workflows/atualizar-dados.yml`.

Seg e qui às 06:17: baixa o GTFS, calcula o SHA-256 dos arquivos, compara com
`dados/feed.sha256`, e **só se mudou** regera os dados, roda o teste do roteador e faz
commit. O GitHub Pages publica sozinho.

**Como explicar:** "É um pipeline de dados simples: extrai, transforma, testa e publica,
e só roda o caro quando a fonte mudou."

---

## Perguntas prováveis numa entrevista (treine responder em voz alta)

1. Por que rodar no navegador e não num servidor? *(custo zero, GitHub Pages, privacidade:
   o endereço não sai do aparelho; Curitiba cabe no celular. São Paulo não caberia:
   aí entraria um servidor tipo OpenTripPlanner.)*
2. Qual a complexidade do RAPTOR? *(cada rodada percorre cada rota no máximo uma vez:
   O(K × (soma das paradas das rotas + baldeações)); K = 3.)*
3. Quanto tempo leva uma busca? *(o teste imprime em ms: rode e decore o número.)*
4. O que acontece se o GTFS mudar de formato? *(o extrator quebra, o workflow falha e não
   publica nada: o app continua com os dados antigos.)*
5. Como você testa? *(`testes/roteador.js` roda trajetos conhecidos; o workflow roda antes
   de publicar. Ponto fraco honesto: não tem asserções automáticas, só saída pra olhar.
   Um próximo passo seria transformar em testes com resultado esperado.)*
6. O que você faria diferente? *(caminhada rua a rua com um roteador de pedestre;
   testes com asserção; TypeScript no roteador.)*
7. Usou IA? *(Responda com tranquilidade: "Sim, em par. Eu defini o problema, as regras e
   testei no uso real; a IA acelerou a escrita. E eu sei explicar e mudar cada parte."
   E aí prove explicando o RAPTOR.)*

---

## Checklist: você está pronto quando consegue...

- [ ] Explicar a descoberta dos pontos de regulação em 1 minuto.
- [ ] Simular o RAPTOR no papel com um exemplo pequeno.
- [ ] Explicar o custo generalizado e por que tirar as opções dominadas.
- [ ] Explicar as duas estratégias de cache do service worker.
- [ ] Mudar um parâmetro do roteador, rodar o teste e explicar o efeito.
- [ ] Responder as 7 perguntas acima sem ler.

Próximo passo depois disso: escrever um teste com asserção de verdade
(`assert` do Node) pra uma rota conhecida. É pequeno, mostra maturidade e você mesmo
consegue fazer.
