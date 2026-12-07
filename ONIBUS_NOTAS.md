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
- **Código aberto**: qualquer um pode fazer *fork*. (Licença ainda não escolhida — ver fila.)
- **Doação voluntária, estilo Shattered Pixel Dungeon:** quem apoia ganha só **cosmético**
  (tema de cores, selo de apoiador, nome na página de agradecimento), nunca vantagem de uso.
  Precisa da chave PIX/link que o criador vai passar (chave aleatória, não CPF).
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

## Onde paramos (05/12/2026)
- **v0.16.0** na branch `claude/tender-lamport-wamubp`: PWA (instalar no celular e no PC,
  funciona offline com os horários guardados), ícone, botão "Instalar o app" na folha Sobre,
  `docs/apresentacao.md`, e-mails reescritos em tom de parceria, este arquivo.
- PR https://github.com/mmbrosium/onibus-curitiba/pull/13 aberto pra colocar no ar (o GitHub Pages publica a `main`). O criador precisa
  **dar merge** no GitHub.
- Tentei criar um GitHub Actions que baixa o GTFS 2×/semana e faz commit automático dos
  dados na `main`; a criação foi bloqueada pela permissão da sessão. **Pendente de decisão do
  criador.** Enquanto isso: o GTFS embutido é a semana 30/11–07/12; o roteador continua
  funcionando depois (usa só o dia da semana), mas os horários não se atualizam sozinhos.

## Fila de pedidos (05/12/2026)
1. **Merge do PR** (criador) → app no ar em https://mmbrosium.github.io/onibus-curitiba/.
2. **Escolher a licença** do código (sugestão: GPLv3, a mesma do Shattered Pixel Dungeon —
   forks têm que continuar abertos; ou MIT, mais livre). Sem licença, legalmente ninguém pode
   fazer fork.
3. **Atualização automática do GTFS** (GitHub Actions) — precisa do ok do criador.
4. **Botão "Apoie o projeto"** (PIX/Apoia.se) + temas cosméticos + página de apoiadores —
   aguardando a chave/link.
5. Criador manda os e-mails e abre a LAI (URBS e AMEP); anotar na tabela de acompanhamento
   de `docs/emails-sistemas.md`.
6. Histórico de GPS (dados abertos da URBS) → tempos reais por horário.
7. Mapa: entender o que "não tá certo" e decidir sobre OpenFreeMap.
8. Layout de PC mais aproveitado (hoje é uma coluna de 640 px no centro; dá pra pôr o mapa
   ao lado da lista em telas largas).
9. Backlog do `CLAUDE.md` (categorias das linhas, caminhada rua a rua, RMC/AMEP, tempo real,
   Encontro "chegar até às X").

## Pausa (07/12/2026)
O criador perguntou se o projeto dá pra ser feito por uma pessoa só e disse que, por agora,
"já é o suficiente". Combinado: o projeto anda **em ciclos curtos** (uma coisa por vez,
entregue e no ar), mantendo tudo **estático** (GitHub Pages, sem servidor) o máximo possível,
automatizando o repetitivo e deixando a porta aberta pra colaboradores (código aberto). Ao
voltar, retomar pela "Fila de pedidos" (merge do PR, licença, atualização automática do GTFS,
botão de apoio).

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
