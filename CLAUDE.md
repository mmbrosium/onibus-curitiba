# CLAUDE.md — contexto do projeto (leia primeiro)

Este arquivo existe pra que **qualquer sessão** (do Claude ou de outra pessoa) pegue o
projeto do ponto onde parou. Mantenha a seção "Estado atual" e "Próximos passos" em dia
a cada versão.

> **Leia também [`ONIBUS_NOTAS.md`](ONIBUS_NOTAS.md)** — decisões combinadas com o criador,
> "onde paramos" e a fila de pedidos. **Atualize esse arquivo ao fim de cada bloco de
> trabalho** (é o que mantém o contexto quando a conversa é compactada ou trocada de chat).

## Visão
App de transporte público que acha **a melhor rota de A até B** e, principalmente,
**otimiza o tempo entre terminais** (em vez de ficar esperando no terminal, saber qual
combinação de linhas chega antes). Começa em **Curitiba (URBS)**, depois:
1. Região metropolitana de Curitiba (linhas da **AMEP**, cartão **Metrocard**)
2. Outras cidades/sistemas — **São Paulo** (SPTrans ônibus + Metrô + CPTM) é o próximo alvo.

## Princípios de arquitetura (decisões tomadas)
- **Dados separados do código.** Extratores (Python, rodam no PC/CI) geram JSON enxuto em
  `dados/`; o app (HTML/CSS/JS puro, sem framework) só lê. Nenhum horário no código.
- **GTFS é a língua comum.** Toda cidade/operadora entra convertida para GTFS (ou já vem em
  GTFS). O app/roteador não sabe de onde veio o dado. Fontes que não têm GTFS (ex.: PDF de
  horário da URBS/AMEP, "Saída Terminal") ganham um **conversor** que gera GTFS.
- **Modos de dado**, do mais simples ao mais rico:
  1. **Somente Papel** (atual): horários de saída dos terminais (GTFS/PDF) + tempos de
     trecho *estimados* (distância do traçado ÷ velocidade média por tipo de linha). Mapa
     base OSM.
  2. **Histórico**: tempos reais de trecho por faixa de horário, calculados dos arquivos
     diários de GPS da URBS publicados no portal de dados abertos (sem chave).
  3. **Tempo real**: WebService da URBS (precisa de credencial — ver
     `docs/pedido-acesso-dados.md`), Olho Vivo da SPTrans etc.
- **Escala:** Curitiba cabe num roteador no navegador (GitHub Pages). São Paulo não cabe
  (GTFS grande demais pro celular) — aí entra um servidor de rotas open source
  (OpenTripPlanner ou MOTIS) consumindo os mesmos GTFS. Não migrar antes de precisar.
- Troncais/ligeirinhos andam em **canaleta** (pouco afetados por trânsito); alimentadoras e
  convencionais sofrem mais. O fator trânsito deve pesar por tipo de linha.

## Estado atual (v0.27.0)
- **Roteador A→B funcionando** (modo Somente Papel), estilo Moovit, sem anúncio/Uber/"baixe o app".
  - `extrator/extrair_rede.py` lê o GTFS e gera `dados/rede.json` (paradas, estações, linhas,
    padrões de percurso + modelo de tempo), `dados/horarios_<servico>.json` e
    `dados/tracados/<linha>.json` (desenho, carregado sob demanda).
  - **Descoberta importante:** no GTFS da URBS cada *ponto de regulação* vira uma "viagem"
    (o ponto está no `trip_id`). Linhas com 2+ pontos no mesmo sentido (203, X49…) dão o
    **tempo de tabela entre pontos**, por hora. O resto é interpolado pela distância do
    traçado com a velocidade medida da própria tabela por categoria/hora.
  - `js/roteador.js`: RAPTOR (até 3 ônibus) rodado com **todos** os raios de caminhada
    (`RAIOS_BUSCA`, 300–1500 m) + custo generalizado (perfis: menos caminhada [padrão], mais
    rápido, menos baldeações — o perfil só ordena). `_selos()` marca "rapida" / "andar" /
    "baldeacao" e garante que essas opções entrem na lista. Junta a
    mesma linha partida em dois padrões (ex.: 250 na Estação Central). "Pega a que vier" =
    outras linhas no mesmo trecho com tempo parecido. 1 passagem só se as trocas forem
    dentro de terminal/tubo.
  - `js/app.js`: telas Rotas (origem/destino, hora, preferência, cartões, detalhe com mapa
    e passo a passo) e Linhas (busca, traçado, saídas do dia, paradas com horário).
  - Endereço: busca local (terminais/tubos/pontos) + Nominatim (só ao confirmar a busca),
    GPS, escolher no mapa. Casa/Trabalho/recentes no localStorage (`oc_*`).
- **Ponto de encontro** (aba Encontro, v0.15): `Rede.alcance()` roda o RAPTOR sem destino e
  devolve a chegada em cada parada; `Rede.encontro()` cruza as pessoas e escolhe paradas que
  minimizam a viagem mais longa (empate: soma; estação ganha de ponto de rua), afastadas
  ≥900 m entre si. O app recalcula a rota de cada um com `planejar()`. "O que tem perto"
  usa a Overpass API (OpenStreetMap). Pessoas salvas em `oc_encontro`.
- **Categorias das linhas** são deduzidas (o GTFS não traz). Expresso é lista fixa;
  `CATEGORIA_MANUAL` no extrator corrige erros.
- **PWA** (v0.16): `manifest.webmanifest`, `sw.js` (cache `oc-<versão>`; casca do app
  "guardado primeiro" e `dados/` "rede primeiro" com 4 s de limite) e `icones/`. Instala no
  celular e no PC e funciona offline. **Troque `VERSAO` no `sw.js` a cada versão.** Botão
  "Instalar o app" na folha Sobre (`beforeinstallprompt`; instruções para iPhone).
- **Apoio** (v0.17): `dados/apoio.json` (pix, pix_nome, link, apoiadores). PIX copia-e-cola
  gerado no app (`pixCopiaCola`, CRC16) + QR (`libs/qrcode`, carregado sob demanda). "Já
  apoiei" (confiança) libera temas (`data-tema` no `<html>`, `oc_apoiador`, `oc_tema`).
- **Atualização automática**: `.github/workflows/atualizar-dados.yml` (seg/qui 06:17 BRT);
  compara `dados/feed.sha256` e só regera/commita se o GTFS mudou.
- **Painel arrastável** (v0.18, celular): `painelEstado('baixo'|'meio'|'alto')`, arrasto por
  pointer events na alça/resumo com projeção do embalo; `enquadra()` usa a altura do painel
  como padding do `fitBounds` (o mapa ocupa a tela toda).
- **v0.19** — `extrator/extrair_gps.py` (GPS diário da URBS → `dados/tempos_gps.json`: perfil
  por parada `b` + fator por hora `m`, chave `linha|1ª parada|última|n`; `Rede.usaTemposGPS()`
  e `rel()` usam o GPS pra distribuir o tempo entre âncoras da tabela; validação com
  `OC_TRAJETOS=arquivo` no extrator). `planejarChegada()` ("chegar até"), `pontosPerto()` e
  `partidasNaParada()` ("perto de você"), guia ao vivo (`iniciaGuia`/`atualizaGuia`, etapas
  ir/bordo/fim), favoritos (`oc_linhas`, `oc_trajetos`), link `?de=lat,lon,nome&para=…&h=HHMM&c=1`,
  caminhada pelas ruas (`caminhoRua`, OSRM FOSSGIS), mapa vetorial OpenFreeMap
  (`libs/maplibre`, carregado sob demanda), `privacidade.html`,
  `linkProblema()` (issue no GitHub sem origem/destino), `avisosDia()`.
- **v0.20** — `js/mapa.js`: camada de mapa (`Mapa.cria(el,{centro,zoom})` → `limpa(grupo)`,
  `linha(pts,{cor,largura,contorno,pontilhado})`, `marca(pt,html,{tam,z,titulo})`,
  `bolinha`, `enquadra(pts,folga)`, `vai`, `visivel`, `centro`, `rumo`, `norte`, `aoMexer`,
  `aoGirar`). MapLibre GL nativo (gira/inclina) com reserva Leaflet (sem WebGL). Coordenadas
  sempre [lat, lon]. `mexido` no app: depois de um gesto, o painel não reenquadra;
  `#btnBussola` e `#btnEnquadra` em `.mapaBotoes`. O CSS do MapLibre põe `position:relative`
  no contêiner: `.mapaDet.maplibregl-map{position:absolute}` corrige.
- **v0.21** — abas **Início** (`pintaInicio`, `pintaSugestoes`: casa↔trabalho conforme onde a
  pessoa está; `vaiAba`) · Rotas · **Trajetos** (`data-v="linhas"`) · Encontro. Nome da linha
  junto do número (`nomesDaRota`, `nome_linha()` no extrator). `abreLinha`: botão Trocar e chave
  "ver ida e volta juntas" (`oc_idaVolta`). Aparência grátis: `data-modo` (claro/escuro, senão
  segue o aparelho) e `data-letra` (grande/maior) no `<html>`, aplicados por um script no
  `<head>` (`oc_modo`, `oc_letra`); `Mapa` lê `data-modo`. Apoio em 3 níveis (`NIVEIS`, `TEMAS`
  com `nivel`, `SELOS_AP`, `oc_apoio = {nivel, desde, ate}`, `maisMeses`), PIX com valor
  (campo 54).
- **v0.22** — busca de endereço local: `extrator/extrair_enderecos.py` (Overpass em quadrados
  4×4 → `dados/enderecos/indice.json` [nome, bairros, pacote] + `p<k>.json` {g: linhas, n:
  [num,lat,lon]}; workflow `atualizar-enderecos.yml`, mensal) e `js/enderecos.js`
  (`Enderecos.carrega/busca/localiza/expande`; abreviações, número separado, interpolação entre
  números conhecidos e "grudada" na rua; `conf` exato/bom/aprox/rua — aprox/rua abrem
  `abrePick(ponto)` pra conferir). Atraso típico: `extrator/extrair_atraso.py` (tabelaVeiculo
  do dia D × GPS do arquivo D+1 → `dados/atrasos.json` {l: {linha: {m,t,c,n}}}, por hora;
  `atraso()`/`textoAtraso()` no app). Páginas por linha: `extrator/gerar_paginas.py` →
  `linhas/*.html`, `sitemap.xml` (regeradas com o GTFS); `?linha=ID` abre a linha. Play Store:
  `docs/play-store.md`; `DA_LOJA` (referrer `android-app://`) esconde o apoio.
- **v0.22.1** — versão nova entra sem abrir duas vezes: `controllerchange` no app recarrega
  sozinho se a pessoa não mexeu (até 15 s) ou mostra `#avisoVersao` ("Toque pra atualizar").
  `carrega()` mostra "Carregando as linhas…" e, se falhar, "Tentar de novo" (`.tentaDeNovo`).
- **v0.23** — lugares com nome (empresas etc.): `extrator/extrair_lugares.py` (Overture Maps
  places pelo S3 público com pyarrow, confiança ≥ 0.5, bairro pelo recorte do OSM) →
  `dados/lugares/meta.json` {cats, bairros, grandes, juntos} + pedaços `<3 ou 4 letras>.json` e
  `<2 letras>_.json` (registro `[nome, cat, end, bairro, lat*1e5, lon*1e5, conf]`). `js/lugares.js`
  (`Lugares.busca(q, perto)`): baixa só os pedaços das palavras digitadas. No app, grupo
  "Lugares" (`#grupoLugares`, preenchido depois; `GERACAO_LUGAR` descarta resposta velha).
  Gerado no workflow `atualizar-enderecos.yml`.
- **v0.24** — viagem em andamento: `GUIA` não para ao fechar o detalhe; `salvaViagem()` guarda
  `oc_viagem` {j, o, d, k, idx, avisos, dia, rede} (a jornada é JSON puro; `chaveRede()` invalida se
  o GTFS mudar); `retomaViagem()` no fim do `carrega()`; `pintaBarraViagem()` (`#barraViagem`);
  `textoGuia()` (usado no painel e na faixa; atraso típico e `perdeu`); `outraRotaDaqui()`;
  `paraGuia(true)` esquece a viagem. Nomes das linhas por extenso: `por_extenso()` em
  `extrair_rede.py` (`EXTENSO_FRASES/PALAVRAS`, `ACENTOS`), nome original em `linhas[].curto`.
- **v0.25** — "Fale com a gente" (`#folhaFeedback`, `abreFeedback(tipo, titulo, sobre)`): ideia /
  algo errado / elogio, contato opcional. Destino em `dados/contato.json`: `google` (url
  `/formResponse` + `campos` entry.N, POST `no-cors`) ou `form` (Formspree, JSON); vazio = abre
  issue no GitHub (`linkProblema(..., pronto)`). Sem internet: fila `oc_fb_fila`, `enviaFila()` no
  `online` e no `carrega()`. Rascunho em `oc_rascunho`.
- **v0.26** — "Da sua casa até…" no Início (`pintaConhecidos`, `#conhecidos`): `Rede.alcance(o, t0)`
  uma vez (cópia do `_star`) + `perto(lugar, 700)` + caminhada; a pé se ≤ 25 min. Origem: "Daqui"
  (GPS, se longe de casa) ou "De casa" (`conhDe`). Lugares em `dados/conhecidos.json` (g: dia/passeio).
- **v0.27** — mascote Oni: `oniSvg(cara)` (""/busca/dorme/feliz/ops; cores por `--oniPele`,
  `--oniChifre`), `esperando(txtOni, txtSimples)` e `vazioOni(cara, html)`; `temOni()` lê `oc_oni`
  (Ajustes → Mascote, `#segOni`). Coleção Japão em `TEMAS` (`g: "jp"`: sakura, matcha, onda, toquio,
  laca): além de `--acento` mudam `--bg/--card/--linha/--topo` e a estampa do topo (`--topoImg`,
  `--topoTam`, `--topoPos`, `--topoBorda`); no topo o destaque usa a versão clara. Selos de máscara
  (`SELOS_AP` com `pele`, `seloHtml`): a cor vai pra `--oniPele` no `<html>`. O nome do app NÃO
  mudou (candidato: OniBus; só depois de checar marca/domínio).
- **Licença GPLv3.** Layout de PC: detalhe com painel à esquerda e mapa à direita (≥1000 px).
- Material para os órgãos: `docs/apresentacao.md` (pitch, contrapartidas, roteiro de reunião,
  perguntas/objeções) e `docs/emails-sistemas.md` (passo a passo, e-mails, texto da LAI).
- Teste do roteador sem navegador: `node testes/roteador.js`.

## Próximos passos
1. Conferir categorias/cores das linhas com quem conhece (Ligeirinho x Troncal etc.).
2. Tempo da caminhada pelo caminho real no roteador (hoje o desenho segue as ruas, mas o
   tempo ainda é linha reta ×1,3).
3. Modelo multi-cidade (`cidades/<id>/`), começando por RMC/AMEP (Metrocard) via PDF→GTFS.
   Pedidos de dados enviados/a enviar: `docs/emails-sistemas.md` (tabela de acompanhamento no fim).
4. Do histórico de GPS: fins de semana (hoje só dias úteis); usar o atraso típico no cálculo
   da rota (hoje só aparece como aviso).
5. Tempo real quando a credencial da URBS chegar (`docs/pedido-acesso-dados.md`). O pedido
   ainda não foi enviado (tabela em `docs/emails-sistemas.md`). A credencial não pode ir no app
   (site público): vai precisar de um intermediário pequeno (ex.: Cloudflare Worker) com ela em
   segredo, que repassa as posições.
6. Testar o PIX num app de banco de verdade (chave já configurada).
7. Encontro: escolher a categoria do lugar (bar, shopping…) antes de calcular.
8. RMC: ver `docs/rmc-e-tempo-real.md`.

## Convenções
- Textos do app e commits em **português**.
- Versão aparece em `index.html` (folha "Sobre", `#versao`), no `sw.js` (`VERSAO`) e no
  `CHANGELOG.md`.
- Site no GitHub Pages (publica a `main`). Login/servidor só no futuro (LGPD).
- Regerar dados: baixar o GTFS (README) e `python extrator/extrair_rede.py feed`.
- App servido por HTTP (GitHub Pages); `file://` não funciona por causa do `fetch`.
- Para testar local: `python3 -m http.server` na raiz.
