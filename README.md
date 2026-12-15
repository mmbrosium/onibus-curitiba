# Ônibus Curitiba

Localizador de rotas de ônibus de Curitiba, pensado pro celular: você diz de onde sai e
pra onde vai, e ele mostra as melhores combinações de linhas — **priorizando o ônibus na
porta em vez de caminhada longa** e mostrando quanto você vai esperar em cada terminal.
Sem anúncio, sem cadastro. HTML, CSS e JavaScript puro, com extrator em Python.

## A arquitetura

O dado oficial vem no formato **GTFS** (~90 MB). O extrator roda no PC, lê o GTFS e gera
arquivos enxutos em `dados/`; o app só lê esses arquivos e calcula as rotas no próprio
celular.

```
.
├── index.html            # o app (abas Rotas e Linhas)
├── css/estilo.css
├── js/roteador.js        # cálculo de rotas (RAPTOR) — roda no navegador e no Node
├── js/app.js             # interface
├── dados/
│   ├── rede.json         # paradas, terminais, linhas, percursos e tempos (gerado)
│   ├── horarios_*.json   # partidas por dia (útil, sábado, domingo/feriado) (gerado)
│   └── tracados/         # desenho de cada linha (gerado)
├── extrator/
│   ├── extrair_rede.py   # GTFS -> dados/
│   └── extrair_tabela.py # parser da "fita" da URBS (quando a credencial chegar)
└── docs/pedido-acesso-dados.md
```

**De onde vêm os tempos:** o GTFS da URBS traz os horários nos *pontos de regulação* de
cada linha (terminais e algumas estações) — a mesma informação da tabela "saída do
terminal". Entre esses pontos, o tempo é estimado pela distância e pela velocidade medida
na própria tabela. Por isso alguns horários aparecem com **~**.

## Instalar no celular ou no PC
Abra https://mmbrosium.github.io/onibus-curitiba/ e use "Instalar app" (Android/Chrome/Edge)
ou, no iPhone, Safari → Compartilhar → "Adicionar à Tela de Início". Depois de aberto uma vez,
funciona sem internet com os horários guardados.

## ⚠️ Como abrir

Como o app **busca** os arquivos de dados, ele precisa ser servido por HTTP —
**abra pela [URL do GitHub Pages](https://mmbrosium.github.io/onibus-curitiba/)**,
não abrindo o arquivo solto no celular (o navegador bloqueia a busca em `file://`).

## Atualizar os dados

1. Baixe e descompacte o GTFS numa pasta `feed/`:
   https://github.com/benaytms/urbs-gtfs/releases/download/latest/gtfs_curitiba.zip
2. Rode o extrator:
   ```
   python extrator/extrair_rede.py feed
   ```
3. Suba os `dados/*.json` atualizados.

Isso já roda sozinho: o GitHub Actions (`.github/workflows/atualizar-dados.yml`) confere o
GTFS toda segunda e quinta e publica se mudou. Pra rodar na hora: aba **Actions** →
"Atualizar dados (GTFS)" → **Run workflow**.

## Roadmap
- [x] Busca das linhas, traçado real, horários do GTFS
- [x] Rotas A→B com baldeação em terminal (modo "somente papel")
- [ ] Caminho a pé rua a rua
- [ ] Linhas metropolitanas (Metrocard / AMEP)
- [ ] Tempos reais por horário (histórico de GPS dos dados abertos)
- [ ] Tempo real (WebService da URBS) e outras cidades

## Apoiar
O app é gratuito e sem anúncio. Quem quiser apoiar encontra o PIX/link no coração no topo do
app (configurado em `dados/apoio.json`). Apoio libera só enfeites (cores), nunca recursos.

## Licença
Código sob **GPLv3** (`LICENSE`): pode copiar, modificar e redistribuir, desde que a versão
derivada continue aberta sob a mesma licença. Os dados de transporte pertencem às suas fontes
(URBS etc.); Leaflet é BSD-2 e qrcode-generator é MIT.

## Créditos
Dados da URBS (Curitiba), via feed GTFS mantido pela comunidade a partir dos
dados abertos do C3SL/UFPR.
