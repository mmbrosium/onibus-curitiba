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
- **Gratuito para sempre, sem anúncio, sem Uber/táxi, sem "baixe o app".**
- **Código aberto, licença GPLv3** (escolhida em 07/12): qualquer um pode fazer *fork* e somar, mantendo aberto.
- **Doação voluntária, estilo Shattered Pixel Dungeon:** quem apoia ganha só **cosmético**
  (tema de cores, selo de apoiador, nome na página de agradecimento), nunca vantagem de uso.
  Feito na v0.17 (`dados/apoio.json`); falta a chave PIX/link (chave aleatória, não CPF).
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

## Onde paramos (10/12/2026)
- No ar: v0.17.0 + PIX configurado (PRs #14 e #15 mergeados).
- O criador testou no celular: **"quando busco o trajeto, ele não 'desce' como no Maps para
  focar"**. Interpretei como o painel do detalhe da rota (que só alternava entre 2 alturas
  e não arrastava). Feito na **v0.18.0**: painel arrastável com 3 alturas e o mapa
  reenquadrando no espaço livre. **Confirmar com o criador se era isso** (outra leitura
  possível: a tela de resultados rolar sozinha até as opções).
- Pergunta-guia do criador para toda mudança: "isso melhora o app pro usuário? em qual
  perspectiva?". Objetivo central: **"andar menos enquanto viaja mais"**.

## Fila de pedidos (07/12/2026)
1. **Merge do PR da v0.18.0** (criador) e testar o painel arrastável no celular. Seguir
   testando: mapa real, instalar, rotas, PIX (ler o QR no app do banco). Conferir na aba
   Actions se "Atualizar dados (GTFS)" roda (dá pra rodar à mão).
2. PIX configurado em 07/12 (chave aleatória em `dados/apoio.json`, nome "Onibus Curitiba"). Falta: o criador testar o QR num app de banco; link do Apoia.se se quiser.
3. Criador manda os e-mails e abre a LAI (URBS e AMEP); anotar na tabela de
   `docs/emails-sistemas.md`.
4. Histórico de GPS (dados abertos da URBS) → tempos reais por horário (próximo passo de
   código sugerido: é o que mais melhora as rotas sem depender de ninguém).
5. Mapa: entender o que "não tá certo" e decidir sobre OpenFreeMap.
6. Tela inicial de PC (hoje a lista é uma coluna de 640 px; o detalhe já usa a tela toda).
7. Backlog do `CLAUDE.md` (categorias das linhas, caminhada rua a rua, RMC/AMEP, tempo real,
   Encontro "chegar até às X").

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
