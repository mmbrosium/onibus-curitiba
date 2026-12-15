# Publicar na Play Store (Android)

O app já é um PWA. Pra entrar na Play Store, ele é **empacotado** como um app Android que
abre o site em tela cheia ("Trusted Web Activity", TWA). Não precisa reescrever nada: toda
atualização do site chega no app sozinha.

## O que falta antes (decisões do criador)

1. **Nome definitivo** (CuritiBus é o preferido; falta verificar no INPI e nas lojas). O nome
   e o **identificador do pacote** (ex.: `br.com.curitibus.app`) vão pra Play Store e o
   identificador **não pode ser trocado depois**.
2. **Domínio próprio** (ex.: `curitibus.com.br`, no registro.br, ~R$ 40/ano).
   Motivo técnico: o Android confere que o app e o site são do mesmo dono por um arquivo em
   `https://<domínio>/.well-known/assetlinks.json`, **na raiz do domínio**. No endereço atual
   (`mmbrosium.github.io/onibus-curitiba/`) a raiz é `mmbrosium.github.io`, que é outro
   repositório. Sem essa conferência o app funciona, mas mostra uma barra de endereço em cima.
   - Alternativa sem domínio: criar o repositório `mmbrosium.github.io` (site do usuário no
     GitHub Pages) só com a pasta `.well-known/assetlinks.json`.
3. **Conta de desenvolvedor do Google Play**: US$ 25, uma vez só. Conta pessoal nova precisa
   de **teste fechado com 12 pessoas por 14 dias** antes de publicar pra todos.

## Passo a passo (quando 1–3 estiverem prontos)

1. Abrir <https://www.pwabuilder.com>, colar o endereço do site e escolher **Android → Google
   Play**. Preencher:
   - Package ID: o identificador escolhido (ex.: `br.com.curitibus.app`)
   - App name / Short name: o nome definitivo
   - Signing key: **"Create new"** — o PWABuilder gera a chave. **Guardar o arquivo `.keystore`
     e as senhas em lugar seguro (fora do repositório)**: sem eles não dá pra atualizar o app.
2. Baixar o pacote. Dentro vem o `assetlinks.json` já com a impressão digital da chave.
3. Publicar esse arquivo em `https://<domínio>/.well-known/assetlinks.json`
   (com domínio próprio: pasta `.well-known/` na raiz deste repositório + arquivo `CNAME`).
4. No Play Console: criar o app, subir o `.aab`, preencher a ficha:
   - Descrição curta: "Rotas de ônibus em Curitiba: menos caminhada, menos espera."
   - Capturas de tela: as de `icones/telas/` servem de base (tamanho de celular).
   - Política de privacidade: `https://<domínio>/privacidade.html`
   - Classificação: Livre. Categoria: Mapas e navegação.
5. **Segurança dos dados** (formulário do Play Console), com base no que o app faz hoje:
   - Coleta de dados pelo desenvolvedor: **nenhuma** (sem conta, sem servidor, sem analytics).
   - Localização: usada **no aparelho**. O trecho a pé é calculado por um serviço do
     OpenStreetMap (routing.openstreetmap.de), que recebe as coordenadas de início e fim
     daquele trecho; a busca de endereço digitada vai pro Nominatim (OpenStreetMap). Declarar
     "localização aproximada/precisa compartilhada com terceiros para funcionalidade do app,
     não armazenada pelo desenvolvedor" — e conferir de novo quando for preencher.
   - Pagamentos: a política da Play Store exige o sistema de pagamento dela pra itens digitais
     **e também pra gorjeta/doação ao desenvolvedor** dentro do app (doação por fora só vale pra
     entidade beneficente reconhecida). Por isso, **na versão da loja o apoio por PIX fica
     escondido**: o app reconhece que foi aberto pela loja (`document.referrer` começa com
     `android-app://`) e não mostra o coração nem a folha de apoio. Pelo site continua tudo
     igual. (Conferir a política na hora de enviar; ela muda.)
6. Teste fechado (12 testadores, 14 dias) → produção.

## iPhone (App Store)

Mais caro (US$ 99/ano) e a Apple aceita mal app que é "só um site". Por enquanto o caminho
no iPhone é instalar pelo Safari (Compartilhar → Adicionar à Tela de Início), que o app já
explica na folha "Sobre".
