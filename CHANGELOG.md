# Changelog — Ônibus Curitiba

Formato baseado em "Keep a Changelog".

## [0.27.0] — 2026-12-25
### Adicionado
- **O Oni, mascote do app** (mora dentro da palavra **ôni**bus; desenho próprio). Aparece
  procurando a rota ("O oni está buscando sua rota…", com frases que variam), dormindo quando não
  tem ônibus ("Nem o oni achou…"), sem jeito quando a internet falha e feliz ao receber um
  feedback. Grátis pra todo mundo; quem preferir esconde em Ajustes → Mascote.
- **Coleção Japão nos enfeites de apoiador**: temas Sakura e Matcha (R$ 1), Grande Onda e Tóquio
  à noite (R$ 5), Laca e ouro (R$ 25). Além da cor, mudam o topo (estampas de pétalas, ondas
  seigaiha, neon) e o fundo, no claro e no escuro.
- **Máscaras de oni como selo**: vermelha (R$ 1), azul (R$ 5) e dourada (R$ 25). O mascote fica
  da cor da máscara escolhida.
- Os temas de Curitiba (ipê, araucária, tubo…) continuam; o visual grátis não mudou.

## [0.26.0] — 2026-12-25
### Adicionado
- **"Da sua casa até…" / "Daqui até…"** no Início: o tempo de ônibus até os lugares mais
  conhecidos de Curitiba já calculado (Rodoferroviária, Rua XV, Praça Tiradentes, Hospital de
  Clínicas, UFPR, Mercado Municipal, MON, Jardim Botânico, Barigui, Ópera de Arame…). Mostra 8,
  com "ver mais". Se a pessoa está longe de casa, dá pra trocar entre "Daqui" e "De casa".
  Tocar abre a rota completa. Lista em `dados/conhecidos.json`.
  - É uma rodada só do roteador (chegada em todas as paradas), então é rápido; os minutos batem
    com a opção mais rápida da rota completa.

### Corrigido
- Ao reabrir o app com uma viagem em andamento, a rota às vezes era desenhada antes de os
  horários do dia carregarem e dava erro. Agora espera os horários.

## [0.25.0] — 2026-12-20
### Adicionado
- **"Fale com a gente"**: mandar ideia, avisar erro ou elogiar **sem cadastro**, de dentro do app
  (Início, Ajustes e "Algo errado nesta rota/linha? Avise", que já leva as linhas e horários).
  Contato opcional pra resposta. Sem internet, a mensagem fica guardada e vai sozinha depois.
  O destino é configurado em `dados/contato.json` (Google Forms ou Formspree); sem configurar,
  segue pelo GitHub com o texto preenchido.

## [0.24.0] — 2026-12-20
### Adicionado
- **A rota escolhida fica até o fim.** Depois de tocar em "Iniciar", a viagem continua mesmo
  saindo da tela da rota, trocando de aba ou fechando o app:
  - uma faixa "Viagem em andamento" fica no pé da tela (toque pra voltar ao guia) e os avisos
    de sair, pegar e descer continuam;
  - a viagem fica guardada só no aparelho e volta sozinha ao abrir o app; termina ao chegar,
    em "Encerrar" ou uma hora depois da chegada prevista.
- **"Outra rota daqui"** no guia: calcula do lugar onde a pessoa está até o mesmo destino. Se o
  ônibus já devia ter passado (contando o atraso típico daquele horário), o botão vira
  **"Perdeu o ônibus? Ver outra rota daqui"**. A viagem antiga só é trocada quando a pessoa
  inicia a nova.
- O guia usa o atraso típico: "passa em ~3 min (07:44) · costuma atrasar ~2" e, depois da hora,
  "costuma atrasar até ~5 min, espere mais um pouco" antes de dizer que passou.

### Mudado
- **Nome das linhas por extenso**, como no ônibus: "Vila Esperança", "Santa Cândida / Capão
  Raso", "Jardim Mercês", "Madrugueiro Boqueirão", "Sítio Cercado"… (123 linhas). O nome curto
  da URBS continua achando a linha na busca ("c raso"). O que é ambíguo ("C. Música", "R. Prado")
  ficou como veio. Em "Pega a que vier" aparece o nome de cada linha.

## [0.23.0] — 2026-12-16
### Adicionado
- **Busca de empresas e lugares pelo nome**, como no Maps: "dbm portão", "hospital pequeno
  príncipe", "shopping estação", "boticário". O OpenStreetMap não tem a maioria das empresas
  (o "dbm" do Portão não está lá); agora o app usa também o **Overture Maps**, base aberta de
  lugares (páginas da Meta, Microsoft, Foursquare e outros; licenças CDLA Permissive 2.0,
  Apache 2.0 e CC0).
  - `extrator/extrair_lugares.py` pega os ~90 mil lugares de Curitiba e região (confiança ≥ 50%,
    sem repetidos, sem pontos de ônibus) e grava em `dados/lugares/`, com categoria em português
    e bairro. Roda junto com os endereços, todo mês.
  - A base é dividida em pedaços pelas primeiras letras das palavras do nome: pra "dbm portão" o
    app baixa só o pedaço de "dbm" e o de "por" (poucos KB) e guarda pra próxima vez. A busca
    roda no aparelho; o texto digitado não sai do celular.
  - Palavra que não está no nome vale pro bairro, pro tipo do lugar ou pra rua ("farmácia
    portão", "dbm arthur bernardes"). Mais perto de você aparece primeiro.

## [0.22.1] — 2026-12-16
### Corrigido
- **Versão nova demorava a aparecer.** O app abre na hora com a cópia guardada no celular; a
  versão nova só entrava na segunda abertura (o teste no celular ainda mostrava a busca antiga
  de endereço). Agora, quando a versão nova chega, o app recarrega sozinho se a pessoa ainda não
  mexeu nele; se já estiver usando, aparece "Versão nova do app. Toque pra atualizar".
- **Trajetos em branco** enquanto a lista de ônibus baixava (internet lenta). Agora mostra
  "Carregando as linhas…" e, se o download falhar, uma mensagem com "Tentar de novo". A busca
  de lugar avisa que os terminais e pontos ainda estão carregando e se atualiza quando chegam.
- Resultados repetidos ao tocar em "Procurar" (mesma rua e bairro duas vezes).

## [0.22.0] — 2026-12-15
### Adicionado
- **Busca de rua e número no próprio aparelho, enquanto digita.** Um amigo do criador não
  conseguiu achar o endereço do trabalho: o Nominatim só acha o número se ele estiver
  cadastrado no OpenStreetMap, e muitos não estão (aí ele devolvia "a rua" no meio, às vezes
  em 3 bairros). Agora:
  - `extrator/extrair_enderecos.py` monta uma base com todas as ruas de Curitiba (desenho e
    bairro) e os números já cadastrados (`dados/enderecos/`); o workflow "Atualizar endereços"
    refaz todo mês.
  - O app sugere as ruas enquanto você digita (aceita "Av. Pref.", "R. Cel.", sem acento, com
    bairro ou CEP no fim) e mostra o bairro pra diferenciar ruas de mesmo nome.
  - O número é achado no mapa: exato, ou entre o número conhecido logo abaixo e o logo acima
    (Curitiba usa numeração métrica: o nº é a distância em metros desde o começo da rua).
    Quando a posição é incerta, o app abre o mapa no lugar estimado pra você conferir e
    arrastar, como "ajustar o pino" no Maps.
  - O Nominatim continua pra lugares, empresas e outras cidades ("Procurar …"), agora com as
    abreviações expandidas.
- **Atraso típico** de cada linha por hora (`extrator/extrair_atraso.py`): cruza a
  programação de cada ônibus (`tabelaVeiculo`, dados abertos da URBS) com o GPS dele e mede
  quando ele saiu de verdade dos pontos de regulação (6 dias úteis, ~100 mil horários
  conferidos). Aparece no cartão da rota ("costuma atrasar ~4 min"), no passo a passo
  ("costuma passar ~4 min depois", "às vezes passa antes: chegue com folga", "costuma ser
  pontual") e na tela da linha. Atualiza junto com o GPS, toda segunda.
- **Uma página por linha** (`linhas/213.html` etc., 310 páginas + `linhas/index.html` +
  `sitemap.xml`), geradas por `extrator/gerar_paginas.py`: horários de dias úteis, sábado e
  domingo, paradas de cada sentido, "próximo ônibus hoje" e botão que abre a linha no app
  (`?linha=213`). É pra quem pesquisa "horário linha 213" no Google cair no app.
- Preparação pra Play Store (`docs/play-store.md`): `id`, atalhos e capturas de tela no
  manifest; a versão da loja esconde o apoio por PIX (regra da loja).
### Mudado
- O nome continua "Ônibus Curitiba" até a marca ser verificada (a troca pra CuritiBus foi
  desfeita).

## [0.21.0] — 2026-12-13
Pedidos de um amigo do criador, que testou o app como usuário.
### Adicionado
- **Aba Início**, que é a primeira tela do app. Tem um botão grande "Pra onde você vai?".
  Com **casa e trabalho salvos**, mostra o ônibus pra pegar agora ("Saia em 3 min · ônibus às
  07:29 em Terminal Boa Vista · chega ~08:14"). Se você está em casa, mostra só a ida ao
  trabalho; se está no trabalho, só a volta. Também traz os ônibus perto de você, as suas
  linhas e as rotas salvas.
- **Nome da linha junto do número** em todo lugar: nos resultados ("213 São João › 250
  Ligeirão Norte / Sul"), no detalhe, no "perto de você" e no aviso do número (toque longo /
  leitor de tela). Corrigidos os nomes que vinham do GTFS ("Interbairros Ii" → "II",
  "Cic" → "CIC", "/" com espaço).
- **Trajeto da linha com ida e volta:** um botão **Trocar** inverte o sentido. A chave
  **"Ver ida e volta juntas"** desenha os dois sentidos no mapa (a volta pontilhada) e mostra
  as saídas dos dois terminais. Linhas com mais de 2 variações têm uma lista de sentidos.
- **Ajustes de aparência, grátis:** tema **automático, claro ou escuro**, e **tamanho do texto**
  (normal, grande, maior). O mapa acompanha o tema. Há um atalho na tela Início.
- **Apoio em três valores (PIX com valor já preenchido)**, só enfeite:
  - **R$ 1:** todas as cores por 1 mês. Vence no mesmo dia do mês seguinte; se esse dia não
    existe, no último dia do mês (31/01 → 28/02).
  - **R$ 5:** cores especiais (Jardim Botânico, Noite curitibana, Pinhão) e o selo do topo à
    sua escolha, por 6 meses.
  - **R$ 25:** tudo pra sempre, mais a cor Dourado e o nome no mural, se a pessoa quiser.
  - Apoiar de novo soma: fica o nível mais alto e o prazo mais longo. Quem já tinha marcado
    "Já apoiei" continua com as cores, sem vencimento.
### Mudado
- Abas: **Início · Rotas · Trajetos · Encontro** (a antiga "Linhas" virou "Trajetos").

## [0.20.0] — 2026-12-11
### Adicionado
- **Mapa que gira e inclina**, como no Google Maps: dois dedos pra girar e pra inclinar
  (no PC, botão direito ou Shift + setas). Quando o mapa está girado aparece a **bússola**:
  um toque e o norte volta pra cima.
- **Botão "mostrar a rota inteira"**: aparece depois que você mexe no mapa; um toque
  reenquadra a rota (no guia ao vivo, centraliza em você).
### Mudado
- **O zoom que você deu fica.** Arrastar o painel pra cima ou pra baixo não reenquadra mais
  o mapa se você já mexeu nele. O app só reenquadra sozinho quando abre uma rota nova ou
  quando você pede.
- O guia ao vivo não puxa o mapa pra sua posição enquanto você está explorando o mapa.
- A rota passa **por baixo dos nomes** de ruas e bairros (dá pra ler o mapa).
- Por dentro: `js/mapa.js` é uma camada única de mapa. Usa o MapLibre GL (vetorial) e, em
  aparelho sem WebGL, o Leaflet com o mapa do OpenStreetMap. Sem internet, o mapa fica com
  fundo liso e a rota continua aparecendo. O Leaflet só é baixado quando precisa.

## [0.19.0] — 2026-12-11
### Adicionado
- **Tempos reais medidos pelo GPS dos ônibus.** `extrator/extrair_gps.py` lê os arquivos
  diários de GPS da URBS (dados abertos C3SL/UFPR, sem chave) dos últimos ~8 dias úteis e mede
  quanto os ônibus levam de verdade entre as paradas, por hora do dia. O roteador continua
  respeitando o horário oficial nos pontos de regulação e usa o GPS pra distribuir o tempo
  entre as paradas (e antes/depois delas). Num dia separado pra teste, o erro mediano do tempo
  de trecho caiu de **16,4% pra 8,6%** (2,5 → 1,4 min no pico). O workflow atualiza isso toda
  segunda (e quando o GTFS muda).
- **Chegar até às X**: além de "sair às", dá pra pedir a hora de chegada. O app mostra as
  opções que chegam a tempo, e o selo "Sai mais tarde" marca a que deixa você sair por último.
- **Ônibus perto de você** na tela inicial: os pontos mais próximos e quando passa o próximo
  ônibus de cada linha (atualiza a cada 30 s). Tocar no ponto abre o quadro de partidas.
- **Guia ao vivo** ("Iniciar" no detalhe da rota): acompanha a viagem pelo GPS do celular (ou
  pelo relógio) e avisa com vibração e notificação a hora de sair, quando o ônibus está
  chegando, "desça no próximo ponto" e "desça agora". A tela fica ligada durante o guia.
- **Favoritos**: estrela nas linhas ("Suas linhas" na tela inicial e no topo da aba Linhas)
  e "Salvar trajeto" ("Trajetos salvos").
- **Compartilhar rota por link**: texto com o passo a passo + link que abre o app já com
  origem, destino e hora.
- **Caminhada pelas ruas**: os trechos a pé (e a bicicleta) são desenhados pelo caminho de
  verdade (OSRM do FOSSGIS); "a pé"/"bicicleta" direto mostram distância e tempo pelas ruas.
- **Mapa novo (OpenFreeMap, vetorial)**: mais limpo, com as linhas de ônibus em destaque,
  claro ou escuro conforme o aparelho. Se o celular não tiver WebGL, volta pro mapa antigo.
- **Privacidade e termos** (`privacidade.html`) e **"Algo errado? Avise"** em cada rota e
  linha (abre um aviso no GitHub já preenchido, sem o seu endereço).
- Avisos de **feriado** (tabela de domingo) e de **tabela da URBS vencida**.
- `docs/rmc-e-tempo-real.md`: o que a AMEP publica (~400 PDFs de horário, sem itinerário) e
  o plano B pra região metropolitana; situação do tempo real.
### Mudado
- Acessibilidade: abas com papel de aba pro leitor de tela, resultados anunciados, foco
  visível no teclado, Esc fecha folhas e telas, respeita "reduzir movimento".
- Se a localização falha depois do toque em "Ver os ônibus perto de mim", o app explica o
  motivo em vez de só voltar pro botão.

## [0.18.0] — 2026-12-10
### Mudado
- **Detalhe da rota no celular com painel arrastável, como no Maps.** O painel tem três
  alturas: **baixo** (só o resumo, mapa em foco), **meio** (padrão, mais baixo que antes) e
  **alto** (passo a passo inteiro). Dá pra arrastar pela alça ou pelo resumo, com embalo do
  dedo. Tocar na alça sobe um nível, e tocar no mapa com o painel no alto volta pro meio.
- O mapa ocupa a tela toda e **reenquadra o trajeto no espaço livre** acima do painel a cada
  mudança de altura. Vale também pro ponto de encontro e pra tela de linha.

## [0.17.0] — 2026-12-07
### Adicionado
- **Rotas: o app sempre compara tudo.** A busca testa todos os raios de caminhada (de
  "ônibus na porta", 300 m, até andar ao terminal), não só os da preferência escolhida, e
  marca as opções com selos **Mais rápida**, **Menos caminhada** e **Menos baldeações**.
  Cada cartão mostra também o total **a pé**. A preferência só muda a ordem da lista.
- **Apoie o projeto** (coração no topo e na folha Sobre): PIX com QR code e "copia e cola"
  (gerado no aparelho, padrão do Banco Central) e/ou link (Apoia.se etc.), configurados em
  `dados/apoio.json`. Quem apoia libera **só enfeites**: 5 cores do app (Ipê amarelo, Ipê
  roxo, Araucária, Tubo, Pôr do sol) e um coração no topo. Funciona na confiança, nada sai
  do aparelho. Mural de apoiadores (só com autorização).
- **PC / tela larga:** detalhe da rota com o passo a passo à esquerda e o mapa grande à
  direita.
- **Atualização automática dos horários:** GitHub Actions baixa o GTFS 2×/semana, regera
  `dados/` só se o GTFS mudou, testa o roteador e publica.
- **Licença GPLv3** (`LICENSE`): qualquer um pode copiar e melhorar, mantendo aberto.
### Corrigido
- Cartão de rota quebrava "1 h 01 min" em duas linhas.

## [0.16.0] — 2026-12-05
### Adicionado
- **Instalar como app (PWA)** no celular (Android e iPhone) e no PC: ícone na tela inicial,
  abre em tela cheia e **funciona sem internet** com os horários guardados. Botão
  "Instalar o app" (ou instruções) na folha Sobre.
- Ícone do app.
- `docs/apresentacao.md`: apresentação do projeto para órgãos de transporte e parceiros, com
  contrapartidas, roteiro de reunião e respostas às objeções mais prováveis.
- `ONIBUS_NOTAS.md`: anotações para continuar o trabalho entre sessões (decisões, onde
  paramos, fila de pedidos).
### Mudado
- E-mails aos sistemas (`docs/emails-sistemas.md`) em passo a passo, pedindo GTFS-Realtime,
  com texto da LAI e em tom de parceria (contrapartidas + convite para reunião).

## [0.15.0] — 2026-12-04
### Adicionado
- **Aba Encontro (ponto de encontro):** cada amigo coloca de onde sai (2 a 6 pessoas) e o app
  acha o lugar **mais justo** pra todo mundo chegar de ônibus — o que deixa a viagem mais
  longa do grupo a menor possível. Mostra 4 opções afastadas entre si, com o tempo e as
  linhas de cada pessoa.
- No detalhe: mapa com a rota de todos até o ponto, passo a passo de cada pessoa,
  **"Mandar pros amigos"** (compartilha o resumo) e **"O que tem perto"** (cafés,
  restaurantes, bares e shoppings do OpenStreetMap).

## [0.14.0] — 2026-12-02
### Virada: de "meu trajeto" para localizador A→B
- **Roteador de verdade** pra Curitiba inteira: escolhe origem e destino (endereço, terminal,
  ponto, GPS ou no mapa) e o app lista as rotas, priorizando **ônibus na porta em vez de
  caminhada longa** (dá pra trocar pra "mais rápido" ou "menos baldeações").
- **Tempos da própria tabela da URBS**: os pontos de regulação do GTFS dão o tempo entre
  terminais/estações por hora do dia; o resto é estimado (marcado com ~).
- Cartões no estilo Moovit (duração, chegada, linhas, caminhada, "saia em X min", espera no
  terminal, 1 passagem x nova passagem) e **"pega a que vier"** (ex.: 213 / 212 / 214).
- Detalhe da rota com mapa (traçado real das linhas) e passo a passo com as paradas.
- Aba **Linhas** nova: traçado, saídas do dia e paradas com horário de cada linha.
- Visual novo (ícones, cores por categoria de linha, modo escuro automático).
### Removido
- Trajeto fixo antigo (`trajeto.json`, `mapa.json`, `linhas.json` e seus extratores).
  `linhas.html` agora redireciona pra aba Linhas.

## [0.13.2] — 2026-11-30
### Corrigido
- O mapa procurava o elemento `#mapaStatus`, removido no layout v0.12. O erro interrompia o
  carregamento antes de pedir a localização, então o **trecho a pé** nunca aparecia.
### Adicionado
- `CLAUDE.md` (contexto do projeto pra qualquer sessão continuar) e `docs/pedido-acesso-dados.md`.

## [0.13.1] / [0.13.0] / [0.12.0] / [0.11.x] — 2026-11
- Layout estilo Maps (mapa em tela cheia + trajeto deslizante), busca de endereço restrita a
  Curitiba, gate casa/trabalho, parser da "fita" (`extrair_tabela.py`), correção dos modais.
  Detalhes no modal "O que mudou?" do app.

## [0.10.0] — 2026-10-30
### Adicionado
- **Setas de sentido (verde)** sobre o trecho usado de cada linha, mostrando pra onde a viagem segue.
  Elas **invertem** quando você troca de aba: na **Ida** descem o mapa (rumo ao centro), na **Volta** sobem (rumo a casa).
- **Trecho a pé (azul pontilhado)** ligando a sua **localização atual** ao ponto de embarque
  (Erasto na Ida, Tubo Rui Barbosa na Volta), com **tempo estimado** no passo de ~5,5 km/h.

### Observação
- O trecho a pé é em **linha reta** por enquanto (aproximação). O caminho rua-a-rua de verdade
  (roteador de pedestre) entra depois. Se Casa/Trabalho estiver definido, o a-pé usa esse ponto.

## [0.9.0] — 2026-10-29
### Mudança de layout
- **Tela unificada**: o **mapa** virou a faixa de cima (visível nas duas abas, Ida e Volta) e o
  **trajeto** passo a passo a faixa de baixo. As duas são **gaveta** — recolhem/expandem pra focar
  no que você quer.
- A aba separada "Mapa" saiu: o mapa agora é compartilhado pelas duas abas (mesmo traçado; o que
  muda é o sentido descrito no passo a passo).

### Adicionado
- Barra de **Casa / Trabalho** no topo. Vem **vazia**; você preenche o endereço, ele é **salvo no
  navegador** (localStorage) e vira um **pino no mapa** (geocodificado na base aberta do OpenStreetMap).

### Observação
- Por enquanto o endereço só marca o pino no mapa — ainda **não recalcula a rota** (quais linhas/pontos)
  a partir dele; isso é o roteador, próximo passo. O trajeto segue o fixo (Rui Barbosa → Cabral → Erasto).

## [0.8.0] — 2026-10-29
### Adicionado
- **Contraste no mapa**: cada traçado ganhou um **contorno branco** (técnica de mapa de metrô)
  que separa a linha do fundo e das outras linhas. A cor real da linha (vermelhão/laranja) não mudou.
- **Pino com o número** de cada linha no mapa — identifica qual é qual sem precisar tocar.
- **Gaveta da linha**: toca no traçado (ou no número) e sobe uma gaveta com os detalhes
  (número, nome, tipo, sentido); toca de novo ou pra fora pra fechar. A linha tocada fica
  destacada no mapa e as outras apagam.

### Planejado (próximo)
- Layout unificado: mapa em cima + trajeto embaixo numa tela só; casa/trabalho no topo.
- Mapa em dois modos: detalhado (atual) e resumido (padrão).

## [0.7.0] — 2026-10-29
### Melhorado (mapa "sério")
- O traçado agora usa os **shapes reais** do GTFS (casados a cada linha por proximidade),
  então **segue as ruas** em vez de ligar paradas em linha reta (não corta mais quarteirões/parques).
- Cada linha é desenhada em **duas partes**: o **trecho que você usa** em linha cheia e o
  **resto do percurso** (que o ônibus faz, mas você não pega) em **pontilhado**.

### Corrigido
- Ponto da **casa** estava caindo na Praça Rui Barbosa (a busca "Erasto Gaertner" pegava uma
  plataforma de lá); agora aponta pra Av. Erasto Gaertner, no Bacacheri.

### Pendente (v0.8)
- Trecho a pé em azul e layout novo (mapa grande + trajeto embaixo), que dependem de
  configurar as coordenadas exatas de casa/trabalho.

## [0.6.0] — 2026-10-28
### Adicionado
- Nova aba **Mapa**: desenha o traçado do trajeto (troncal 203 em vermelho, alimentadoras em laranja),
  marca os pontos-chave (Rui Barbosa, Terminal Cabral, casa/Erasto) e mostra a **sua localização atual**
  (ponto azul, via GPS do navegador — pede permissão).
- Novo extrator `extrair_mapa.py`, que gera `dados/mapa.json` (traçado via pontos de parada).
- Biblioteca de mapa **Leaflet embutida no repo** (`libs/leaflet/`) — não depende de CDN externo.

### Nota
- O traçado é montado ligando os pontos de parada (o feed não liga os "shapes" às linhas), então segue
  a forma da rota, não a curva exata da rua. O mapa-base vem do OpenStreetMap.

## [0.5.0] — 2026-10-28
### Adicionado
- A Volta agora **calcula a partir de "saio do trabalho às agora"**: estima a chegada no
  tubo Rui Barbosa, no Terminal Cabral e em casa (tempos com "~" são estimados).
- Seletor de hora passou a **funcionar no mouse**: setas ▲▼, scroll de 1 em 1, sem selecionar texto.

### Corrigido
- **São João (213)** no lugar do **Colina Verde (211)** nas alimentadoras da Volta — o Colina
  não passa perto de casa (faz outro trajeto); o São João sai do Cabral e passa na Erasto.

## [0.4.0] — 2026-10-28
### Mudança estrutural (a "virada da fiação")
- Os horários **saíram do código** e agora moram em `dados/trajeto.json`, gerado
  pelo novo extrator `extrair_trajeto.py`. O app passou a **ler** esse arquivo.
- App separado em arquivos de verdade: `index.html` + `css/estilo.css` + `js/app.js`.
- `index.html` virou o **Meu trajeto** (Ida/Volta); a busca das 309 linhas foi para
  `linhas.html`.

### Corrigido
- "Próxima saída" pegava um ônibus de madrugada por engano em alguns horários —
  agora a lista é ordenada pela hora real antes de escolher a próxima.

### Atenção
- O app agora precisa ser aberto pela **URL do GitHub Pages**, não pelo arquivo solto.

## [0.3.0] — 2026-10-27
- Aba **Ida** (casa → trabalho) montada.

## [0.2.3] — 2026-10-27
- Cor dos numerais por tipo (troncal vermelho / alimentadora laranja); seletor com
  5 horários visíveis; tema roxo meia-noite com mais contraste.

## [0.2.2] — 2026-10-27
- Seletor com 3 visíveis, horas/minutos circulares, "vai-um" mais liso.

## [0.2.1] — 2026-10-27
- Seletor de hora em painel, com "vai-um"; engrenagem com o changelog no app.

## [0.2.0] — 2026-10-27
- 3 abas (Ida/Volta/Consolidado); Volta dinâmica na hora atual; seletor em rolo;
  correção do Solar 00:15 (último da frota, não o primeiro).

## [0.1.0] — 2026-10-27
- App base: busca das 309 linhas + extrator Python; primeiro protótipo da Volta.

---
## Planejado
- **Perto:** Consolidado; minimapa com o traçado das linhas (shapes).
- **Médio:** busca livre de origem/destino.
- **Longe:** tempo real (GPS) e linhas metropolitanas (Metrocard/Pinhais) — dependem de dado que ainda não temos.
