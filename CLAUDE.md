# CLAUDE.md — contexto do projeto (leia primeiro)

Este arquivo existe pra que **qualquer sessão** (do Claude ou de outra pessoa) pegue o
projeto do ponto onde parou. Mantenha a seção "Estado atual" e "Próximos passos" em dia
a cada versão.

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

## Estado atual (v0.13.2)
- `index.html` + `js/app.js`: **trajeto fixo** do autor (casa Bacacheri ⇄ trabalho centro,
  via Terminal Cabral; linhas 203/250 troncais, 212/213/214 alimentadoras). Casa/Trabalho
  digitados só viram pino no mapa — **ainda não há roteador**.
- Tempos de trecho são constantes em `js/app.js` (`EST`).
- `dados/mapa.json` é pré-gerado só para esse trajeto (`extrator/extrair_mapa.py`).
- `linhas.html`: busca nas 309 linhas (`dados/linhas.json`).
- `extrator/extrair_tabela.py`: parser da "fita" (getTabelaLinha) pronto, esperando credencial.
- Limitação conhecida do GTFS de Curitiba: só traz horário de **saída do terminal de origem**;
  paradas do meio vêm sem horário.

## Próximos passos (ordem combinada)
1. ~~Corrigir bug do GPS (`#mapaStatus`)~~ ✔ v0.13.2
2. Visual novo (ícones, cartões de rota estilo Maps, cores coerentes com URBS, dark mode).
3. Roteador A→B "Somente Papel": extrator gera paradas + linhas + terminais + traçados da
   cidade inteira; app calcula opções (a pé → linha → terminal → linha → a pé) e ordena por
   tempo total e espera no terminal.
4. Modelo multi-cidade (pasta `cidades/<id>/` com config + dados), começando por RMC/AMEP.
5. Histórico de GPS (dados abertos) → tempos reais por horário.
6. Tempo real quando a credencial da URBS chegar.

## Convenções
- Textos do app e commits em **português**.
- Versão aparece em `index.html` (rodapé do trajeto + modal "O que mudou?") e no `CHANGELOG.md`.
- App servido por HTTP (GitHub Pages); `file://` não funciona por causa do `fetch`.
- Para testar local: `python3 -m http.server` na raiz.
