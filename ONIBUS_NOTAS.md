# Ônibus Curitiba — anotações para continuar o trabalho

Este arquivo é o **ponto de partida** para uma sessão nova do Claude (ou qualquer pessoa)
continuar o projeto sem perder o fio da conversa, mesmo depois de a conversa ser
**compactada** ou levada para outro chat.

## Regras deste arquivo (para o Claude)
1. **Leia este arquivo e o `CLAUDE.md` antes de qualquer coisa** numa sessão nova ou depois
   de uma compactação.
2. **Atualize ao fim de cada bloco de trabalho** (e sempre que o criador pedir algo novo ou
   decidir algo): seção "Onde paramos", "Fila de pedidos" e, se for o caso, "Combinado com o
   criador". Faça commit junto com o trabalho.
3. Escreva como recado para você mesmo: o que foi feito, o que o criador quer, o que falta e
   por quê. Datas no formato DD/MM/AAAA.
4. **Este arquivo é público** (fica no GitHub). Não coloque e-mail, telefone, endereço, CPF,
   chave PIX pessoal, senhas ou credenciais. Credencial vai em *secret*, nunca no repositório.
5. `CLAUDE.md` = arquitetura e estado técnico. Este arquivo = conversa, decisões e fila.

## Quem é quem
- **Criador:** dono do repositório `mmbrosium/onibus-curitiba`. Desenvolve sozinho ("exército
  de um homem só"), usa o app no dia a dia, fala português e conversa por voz/texto longo.
  Gosta de trabalhar **junto** (troca de ideias, não só código) e aprova olhando o resultado.
- Ele tem armazenamento disponível (~400 GB de conta de estudante) para quando precisar de
  servidor/backup.

## O que é o projeto (visão do criador)
Um **"Moovit de graça"**, feito em Curitiba e para Curitiba e região metropolitana, depois
outros estados (São Paulo com metrô é o grande alvo). Acha a melhor rota de A até B **com
menos caminhada e menos espera no terminal**. Alternativa (e, se der, concorrente) aos apps
genéricos.

## Combinado com o criador (decisões — não mudar sem perguntar)
- **Sempre mandar o link do site nas respostas** (pedido de 17/12), pra ele tocar e abrir direto:
  https://mmbrosium.github.io/onibus-curitiba/ — lembrar que o site publica a `main`, então
  mudança só aparece lá depois que o PR é juntado (dizer isso quando for o caso).
- **Gratuito para sempre, sem anúncio, sem Uber/táxi, sem "baixe o app".**
- **Código aberto, licença GPLv3** (escolhida em 07/12): qualquer um pode fazer *fork* e somar, mantendo aberto.
- **Doação voluntária, estilo Shattered Pixel Dungeon:** quem apoia ganha só **cosmético**
  (tema de cores, selo de apoiador, nome na página de agradecimento), nunca vantagem de uso.
  Feito na v0.17 (`dados/apoio.json`, chave PIX aleatória configurada). **v0.21: três valores**
  (pedido de 13/12): R$ 1 = cores por 1 mês (vence no mesmo dia do mês seguinte, com ajuste no
  fim do mês); R$ 5 = cores especiais + selo, 6 meses; R$ 25 = tudo pra sempre + Dourado +
  mural. Claro/escuro e texto maior são **grátis** pra todos.
- **Comercializar depois (ideia do criador, 13/12, não decidido):** "inicialmente gratuito, paga
  se quiser, se pagar tem coisa exclusiva" (F2P). Hoje tudo é na confiança, no aparelho. Para
  conferir pagamento ou ter algo exclusivo de verdade é preciso servidor e login (LGPD). A GPLv3
  permite vender e cobrar por serviço, mas o código continua aberto.
- **Nome: CuritiBus é o preferido (13/12), mas só entra depois de verificado** (15/12: INPI,
  domínio, lojas de app). Até lá o app continua "Ônibus Curitiba". A troca já foi feita uma vez
  e desfeita (commit "Revert Novo nome: CuritiBus"): pra aplicar, é só reverter esse revert.
  O criador viu que o "Curitiba Já" (app geral da prefeitura) tem transporte, mas copia o Maps.
- **Site + app, celular + PC, tudo interligado.** Hospedado no **GitHub Pages**. O "app" é o
  próprio site instalado (PWA) — feito na v0.16.0.
- **Dados do usuário só no aparelho (localStorage)** por enquanto. **Login/cadastro fica pra
  depois**: exige servidor, LGPD, política de privacidade e coleta mínima. Quando vier, será
  opcional, para sincronizar entre aparelhos.
- **Diplomacia, não conflito** com os órgãos de transporte: chegar como parceiro, oferecer
  contrapartidas, pedir reunião. A LAI é plano B (canal oficial com prazo), sempre em tom
  cordial. Material: `docs/apresentacao.md` (pitch + perguntas/objeções) e
  `docs/emails-sistemas.md` (passo a passo + e-mails + texto da LAI).
- O criador vai **mandar os e-mails de outro endereço**, ele mesmo. Não criar rascunhos no
  Gmail dele.
- Mapa: OpenStreetMap (gratuito). Upgrade possível: OpenFreeMap via MapLibre GL Leaflet
  (sem chave). Ainda não decidido — o criador achou que o mapa "não tá certo"; falta ele dizer
  o que exatamente.
- Textos do app e commits em português. Interface no estilo Moovit, mobile first.

## Onde paramos (16/12/2026)
- PR #17 (v0.20–v0.22) juntado. O criador testou no celular e achou 2 problemas:
  1. A busca de endereço ainda era a antiga: o celular rodava a cópia guardada (o service worker
     entrega a casca guardada primeiro; a versão nova só entrava na 2ª abertura).
  2. Trajetos em branco: a lista só aparecia depois de baixar `rede.json` (800 KB) e não havia
     "carregando" nem mensagem de erro.
  Corrigido na v0.22.1 (recarrega sozinho / aviso "Toque pra atualizar"; "Carregando as
  linhas…" e "Tentar de novo"). Nominatim sem resultado repetido.

- O criador confirmou que a v0.22.1 corrigiu os dois problemas. Próximo pedido: **busca igual à
  do Maps** — testou "dbm portão" (empresa no Portão) e o app não achou; o Maps acha. Causa: o
  OpenStreetMap não tem a maioria das empresas. Solução na v0.23: base aberta de lugares do
  **Overture Maps** (Meta/Microsoft/Foursquare, licença livre, só pede o crédito) — tem o "DBM
  Call Center" com o endereço certo. ~90 mil lugares de Curitiba e região, busca no aparelho.
- Ideia pra depois, se faltar empresa: cadastro aberto de CNPJ da Receita Federal (nome fantasia +
  endereço, sem coordenada; dá pra achar o ponto com a nossa base de endereços).

## 20/12/2026
- v0.23 no ar (PR #18): "dbm portão" acha o DBM Call Center. Site liberado no ambiente pra
  conferir depois de cada PR.
- Pedidos: (1) **tempo real**; (2) nome dos ônibus nas linhas e rotas; (3) a rota escolhida
  ficar até o fim ou até a pessoa escolher outra a partir de onde está.
- (2) e (3) feitos na v0.24. (1) depende da credencial da URBS: o pedido **ainda não foi
  enviado** (`docs/emails-sistemas.md`, E-mail/LAI da URBS). Enquanto isso o guia usa o atraso
  típico. Pista não verificada: servidor socket.io público citado no TabNews (falta o link;
  só usar se for público e permitido).
- Perguntar ao criador o que significam as abreviações que ficaram: "C. Música" (150),
  "R. Prado" (164), "A. Munhoz" (464), "C. Belém / S. Filho" (516), "R. Negro" (689),
  "P. Belo" (710), "L.D." (520).

- PR #19 aberto (v0.24). Pedido seguinte: um jeito do usuário mandar feedback → v0.25 "Fale com
  a gente" (sem cadastro). **Falta o criador escolher o destino** e preencher
  `dados/contato.json`: Google Forms (recomendado: grátis, sem limite, respostas numa planilha)
  ou Formspree. Até lá, o envio cai no GitHub (precisa de conta). Passo a passo em
  `docs/feedback.md`. Nunca pôr e-mail pessoal no arquivo (é público).

## 25/12/2026
- Ideia de um amigo do criador: salvar a casa e já mostrar as rotas até os lugares mais
  conhecidos (Rodoferroviária, MON, Rua XV…), calculadas sozinhas → v0.26 "Da sua casa até…".
  Próximo possível: a pessoa escolher/adicionar os lugares dela nessa grade.
- Nomes sugeridos pelo amigo: Oni Bonde, Oni Bus, Urbus, Ur Bus, Your Bus. Opinião passada:
  evitar "Urbus/Ur Bus" (confunde com a URBS, a empresa da prefeitura: risco de marca e de
  parecer app oficial) e "Your Bus" (inglês, genérico). CuritiBus continua o preferido, mas
  só aplicar depois de checar a marca (INPI) e o domínio.
- Feedback (v0.25) aguardando o criador escolher Google Forms ou Formspree.

- Mesma data, depois: o criador explicou que "Oni Bus" é pela estética japonesa (o oni, o
  ogro do folclore) e curtiu as falas do mascote. Feito na v0.27: mascote Oni, falas, coleção
  Japão de temas e máscaras de oni pros apoiadores. **Nome: OniBus virou o favorito**, mas
  continua "Ônibus Curitiba" no app até checar INPI, domínio e lojas ("ônibus" é palavra comum;
  registrar junto com o mascote ajuda). Não copiar nada de jogos/animes (ex.: Onimusha é marca
  da Capcom): o oni é do folclore e o desenho é nosso.
- Ideias pra depois: roupinhas do mascote (capa de chuva, cachecol), oni no ícone do app quando
  o nome mudar, a pessoa escolher os próprios lugares na grade "Da sua casa até…".

## Antes (15/12/2026)
- O criador mandou fazer "tudo de uma vez, menos o nome" (nome só depois de verificar).
- Retorno do amigo: **não achou o endereço do trabalho**. Causa: o Nominatim só acha o número
  se ele estiver no OpenStreetMap; senão devolve a rua inteira (às vezes em 3 bairros) ou
  nada ("Av. Pref."). Solução na v0.22: base própria de ruas + números (OSM) e busca no
  aparelho enquanto digita, com o número estimado entre os conhecidos e mapa pra conferir.
  **Não precisa pedir nada ao Google**: a API de endereços deles é paga por uso, a chave ficaria
  exposta no site e os termos não deixam usar o resultado num mapa que não seja o do Google.
- Ainda vale perguntar ao amigo **o que ele digitou** (sem mandar o endereço pra cá se não
  quiser) pra testar o caso dele.
- v0.22 também: atraso típico por linha/hora, uma página por linha pro Google, preparo da Play
  Store (bloqueado por nome + domínio).
- Testado com endereços reais (Av. Sete de Setembro 3165, Av. Pref. Erasto Gaertner 1000, R. Pe.
  Agostinho 1500, Comendador Araújo 143…): acha o número certo ou estima bem. Ajustes do fim do
  dia: rua de outra cidade com o mesmo nome (XV de Novembro de São José) vai pra depois e mostra a
  cidade; com número digitado ganha o trecho da rua que tem aquela numeração (Mateus Leme tem dois
  trechos); "Rua 24 de Maio" não vira "Rua, nº 24"; "13 de maio" acha "Treze de Maio".
- Download da Geofabrik às vezes falha no GitHub Actions: o workflow tenta 6 vezes.

## Onde paramos (13/12/2026)
- O amigo do criador testou e deu retorno. Pediu: nome do ônibus junto do número; uma tela
  inicial ("tá meio off"); ida/volta com um botão liga/desliga e uma visão "consolidada";
  uma aba "Trajetos"; sugestões de ônibus depois de salvar casa e trabalho; acessibilidade
  para jovens, adultos e idosos, "sem capacitismo"; apoio em 3 valores. Tudo isso entrou na
  **v0.21.0**.
- Falta o criador escolher o **nome** do app e testar no celular dele e com o amigo.

## Onde paramos antes (11/12/2026, tarde)
- v0.19.0 no ar (PR #16 mergeado). O criador testou e pediu: **manter o zoom ao arrastar o
  painel**, **mapa girável** e **botão do norte**, "como no Maps". Feito na **v0.20.0**
  (MapLibre nativo via `js/mapa.js`, bússola, "mostrar a rota inteira").
- Testes feitos no Chromium **emulando iPhone 13** (tela/toque/user agent). Não é o Safari de
  verdade: o WebKit não está instalado no ambiente. Android: o criador testa no celular dele.
- O criador vai pedir pra **um amigo testar como usuário** (usando as rotas no dia a dia) e
  trazer o retorno → usar como base de melhorias.
- Ainda confirmar: se o "não desce como no Maps" era o painel (v0.18.0).
- Pergunta-guia do criador para toda mudança: "isso melhora o app pro usuário? em qual
  perspectiva?". Objetivo central: **"andar menos enquanto viaja mais"**.

## Plano para o app dar certo (proposto em 13/12/2026)
1. **Acertar sempre** (confiança é tudo): testes reais do criador e do amigo por 1–2 semanas;
   "atraso típico" por linha/horário (GPS histórico); tempo de caminhada pelas ruas no roteador;
   tempo real quando a URBS liberar.
2. **Ser encontrado:** domínio próprio (ex.: curitibus.com.br, ver no registro.br); uma página
   por linha ("horário da linha 213 São João") gerada pelo extrator, pra quem pesquisa no Google;
   publicar na Play Store empacotando o PWA (TWA); divulgação em r/curitiba, grupos de bairro,
   centros acadêmicos (UFPR, UTFPR, PUC).
3. **Medir sem rastrear:** contador de visitas sem cookies (ex.: GoatCounter) — decisão do
   criador, exige atualizar a privacidade.
4. **Proteger o nome:** pesquisar e registrar a marca no INPI; MEI se for receber dinheiro.
5. **Crescer:** RMC/Metrocard (o que os outros não têm), depois o resto.

## Fila de pedidos (11/12/2026)
1. **Merge do PR** (criador) e testar no celular: guia ao vivo numa viagem de verdade (os
   avisos de "desça no próximo ponto" e a vibração), "perto de mim", "chegar até", mapa novo,
   compartilhar link. Testar o PIX no app do banco.
2. O criador pode mandar prints comparando Moovit, Maps e o nosso app no mesmo trajeto
   (comparação de uso, não engenharia reversa) → ajustar o que estiver pior.
3. Link do post do TabNews sobre o feed socket.io (pra avaliar se é público e permitido).
4. RMC plano B: começar por **uma** cidade (Araucária ou SJP): PDFs da AMEP → CSV revisado →
   GTFS; itinerário pelo OpenStreetMap (consulta Overpass numa Action).
5. E-mails/LAI (URBS e AMEP): o criador manda; anotar em `docs/emails-sistemas.md`.
6. Ideias: atraso típico por linha/horário (do histórico de GPS); Encontro escolhendo a
   categoria do lugar; tela inicial de PC com 2 colunas; conferir categorias das linhas.

## Histórico resumido das conversas
- **até 02/12:** análise do app antigo, correção de GPS, orientação sobre a chave da URBS,
  roteador A→B estilo Moovit (v0.14.0).
- **04/12:** recap + e-mails para AMEP, Metrocard, Araucária, SJP e URBS; aba Encontro
  (ponto de encontro justo entre amigos, v0.15.0); pesquisa: não existe Moovit aberto com
  tempo real pra Curitiba no GitHub (Transitous/MOTIS e OpenTripPlanner são os motores
  abertos mais próximos; há relato de um servidor socket.io público da URBS com posição dos
  ônibus a cada 60 s, não verificado).
- **05/12:** e-mails em passo a passo pedindo GTFS-Realtime + texto da LAI; conversa sobre
  diplomacia (o criador teme negativa por o app não dar lucro aos órgãos) → apresentação com
  objeções e contrapartidas; modelo de doação cosmética; decisão de site+PWA no GitHub Pages,
  login só no futuro; criação deste arquivo (v0.16.0).
- **07/12:** conversa sobre fazer o projeto sozinho (o criador percebeu que ninguém faz nada
  sozinho: ferramentas e IA são o "trator" da fazenda, e a fazenda continua sendo dele);
  licença GPLv3, selos nas rotas, apoio com PIX e temas, layout de PC, atualização automática
  do GTFS (v0.17.0).
- **10/12:** feedback do celular ("não desce como no Maps") → painel arrastável (v0.18.0).
- **11/12:** "façamos isso tudo" → v0.19.0 (GPS histórico validado: erro do tempo de trecho
  16,4% → 8,6%; chegar até às X; perto de você; guia ao vivo; favoritos; compartilhar;
  caminhada pelas ruas; OpenFreeMap; privacidade; reportar; avisos; acessibilidade;
  levantamento AMEP/tempo real).
- **13/12:** retorno do amigo → v0.21.0 (aba Início com sugestão casa↔trabalho, nome das
  linhas, ida/volta, Trajetos, tema claro/escuro e texto maior grátis, apoio R$ 1/5/25).
- **11/12 (tarde):** zoom mantido ao arrastar o painel, mapa que gira/inclina com bússola e
  "mostrar a rota inteira" (v0.20.0); teste com iPhone emulado; amigo vai testar como usuário.
