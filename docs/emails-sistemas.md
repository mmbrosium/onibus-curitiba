# Pedido de dados aos sistemas de transporte — passo a passo

Objetivo: conseguir **horários, itinerários, pontos** e, principalmente, a **posição dos
ônibus em tempo real (GPS da frota)** de cada sistema, pra mostrar os ônibus chegando no app,
como o Google Maps e o Moovit fazem.

O termo técnico que o pessoal de TI dos órgãos reconhece:
- **GTFS**: horários, linhas, pontos e itinerários (o "papel").
- **GTFS-Realtime**: posição dos veículos e previsão de chegada em tempo real. É o padrão
  que Google Maps e Moovit usam.

**Tom: parceria, não cobrança.** Os e-mails chegam como proposta (o que pedimos + o que
oferecemos em troca + convite pra mostrar o app). Antes de mandar, leia
[`apresentacao.md`](apresentacao.md): tem o roteiro da reunião e as respostas pras
perguntas e objeções mais prováveis ("vão lucrar?", "e se mostrar horário errado?", "o GPS é
da operadora"…).

---

## Passo 0 — Preparar (uma vez só)

1. **Escolha o e-mail de envio** (o outro endereço que você vai usar) e use **sempre o
   mesmo** pra todos, pra concentrar as respostas.
2. **Troque nos textos** o que está entre `[colchetes]`: `[seu nome]`, `[cidade/bairro]`,
   `[telefone/WhatsApp]`, `[seu e-mail]`. CPF só no e-mail da URBS (eles pedem pra emitir a
   credencial) e no cadastro da LAI.
3. **Deixe o app no ar antes de mandar.** Os e-mails citam
   `https://mmbrosium.github.io/onibus-curitiba/` — ele só funciona depois que a versão nova
   for publicada na `main`. Se mandar antes, apague essa linha e deixe só o link do código.
4. **Crie a conta na LAI** (Lei de Acesso à Informação) em dois lugares:
   - **Prefeitura de Curitiba** (pra URBS): portal da transparência da Prefeitura →
     "Acesso à Informação" / "e-SIC".
   - **Governo do Paraná** (pra AMEP): portal da transparência do Estado →
     "Acesso à Informação" / "Pedido de informação".
   - Araucária e São José dos Pinhais: cada prefeitura tem o seu e-SIC no portal da
     transparência (só use se o e-mail não tiver resposta em ~10 dias).

   Por que a LAI: e-mail pode ficar sem resposta; a LAI **obriga** resposta em
   **20 dias** (+10 com justificativa) e gera **número de protocolo**.

---

## Passo 1 — Mandar os e-mails (ordem sugerida)

| # | Quem | Para | Cc | Confiança no endereço |
|---|---|---|---|---|
| 1 | **URBS** (Curitiba) | `dadosabertos@sit.curitiba.pr.gov.br` | `ouvidoriaurbs@urbs.curitiba.pr.gov.br` | boa |
| 2 | **AMEP** (linhas metropolitanas da RMC) | `transportes.ouvidoria@amep.pr.gov.br` | `ouvidoria@amep.pr.gov.br` | média |
| 3 | **São José dos Pinhais** – Semutt | `semutt@sjp.pr.gov.br` | `transporte.transito@sjp.pr.gov.br` | boa |
| 4 | **Araucária** – CMTC (Triar) | `novotriar@cmtc-araucaria.net` | — | baixa (de 2014) |
| 5 | **Metrocard** (cartão metropolitano) | `sac@cartaometrocard.com.br` | — | baixa (antigo) |

Se algum **voltar** (endereço inexistente), use a alternativa:
- AMEP: formulário em amep.pr.gov.br/ouvidoria · (41) 3320-6900 · WhatsApp (41) 98448-5642
- Metrocard: chat/WhatsApp no cartaometrocard.com.br · (41) 3093-3232
- Araucária: ouvidoria/e-SIC da Prefeitura de Araucária · (41) 3074-2929
- SJP: (41) 3381-6681

Os textos estão logo abaixo (E-mail 1 a 5). Copie o **Assunto** e o **corpo** de cada um.

## Passo 2 — Abrir a LAI no mesmo dia (URBS e AMEP)

Copie o **Texto da LAI** (no fim deste arquivo) no e-SIC:
- Prefeitura de Curitiba → órgão **URBS**.
- Governo do Paraná → órgão **AMEP**.

A Metrocard é associação privada (não cabe LAI); quem responde por ela é a AMEP, por isso o
pedido da AMEP já inclui o Metrocard.

## Passo 3 — Anotar e cobrar

1. Preencha a tabela de acompanhamento (fim do arquivo) com data, canal e protocolo.
2. **Sem resposta em 10 dias** no e-mail → reenviar o mesmo e-mail com "Reiterando o pedido
   enviado em [data]" na primeira linha, e abrir a LAI na prefeitura (Araucária/SJP).
3. **LAI sem resposta em 20 dias** → o próprio e-SIC tem o botão de **recurso**; use.
   A LAI é o canal oficial com prazo, não confronto: mantenha o mesmo tom cordial.
4. **Resposta negativa** → agradeça e pergunte o que faltaria pra virar "sim" (formato,
   termo, autorização). Veja "Se a resposta for não" em `apresentacao.md`.
5. **Chegou resposta com dados** (planilha, PDF, link, GTFS, credencial) → me manda que eu
   converto pro app. **Credencial/senha nunca vai pro repositório** — me diga que chegou e a
   gente guarda como *secret*.

---

## E-mail 1 — URBS (Curitiba)

**Para:** dadosabertos@sit.curitiba.pr.gov.br
**Cc:** ouvidoriaurbs@urbs.curitiba.pr.gov.br
**Assunto:** Solicitação de acesso a dados de tempo real (GTFS-Realtime / WebService) para app gratuito

> Olá, tudo bem?
>
> Meu nome é [seu nome] e moro em [cidade/bairro]. Estou desenvolvendo, por conta própria e
> **sem fins lucrativos**, um aplicativo gratuito de rotas de ônibus em Curitiba. Ele já usa
> o GTFS publicado pela URBS e calcula a melhor rota entre dois pontos, com o mínimo de
> caminhada e menos espera nas integrações entre terminais. Não tem anúncio, não pede
> cadastro e o código é aberto:
>
> - Código-fonte: https://github.com/mmbrosium/onibus-curitiba
> - App: https://mmbrosium.github.io/onibus-curitiba/
>
> Para mostrar os ônibus **chegando em tempo real**, como fazem Google Maps e Moovit,
> gostaria de solicitar:
>
> 1. **Acesso aos dados de posição da frota em tempo real**, de preferência no padrão
>    **GTFS-Realtime** (VehiclePositions / TripUpdates), se a URBS já gera esse feed;
> 2. Se não houver GTFS-Realtime, uma **credencial de acesso ao WebService do Transporte
>    Coletivo de Curitiba** ("WEB-SERVICE – TRANSPORTE COLETIVO DE CURITIBA"), para os métodos
>    de linhas, pontos, tabela horária (getTabelaLinha) e **posição dos veículos**;
> 3. A confirmação de que o **GTFS estático** continua sendo atualizado, e o endereço oficial
>    para baixá-lo.
>
> **Em troca, me comprometo a:** citar a URBS como fonte em todas as telas; não repassar a
> credencial a terceiros (ela fica num servidor, nunca exposta no app); não vender os dados
> nem usá-los com publicidade; avisar quando um horário for estimado; respeitar os
> limites de uso que vocês definirem; e **devolver os erros que eu encontrar nos dados**. Se
> for melhor para vocês, formalizo num termo de uso simples ou num Acordo de Cooperação
> Técnica, sem custo para nenhum dos lados.
>
> Também gostaria muito de **mostrar o app numa conversa rápida** (uns 20 minutos, online ou
> presencial), no dia e horário que for melhor. A apresentação do projeto, com objetivos e
> perguntas frequentes, está aqui:
> https://github.com/mmbrosium/onibus-curitiba/blob/main/docs/apresentacao.md
>
> Se este não for o setor certo, agradeço se puderem encaminhar ou indicar o responsável.
>
> Muito obrigado pela atenção!
>
> [seu nome] · CPF [___]
> [telefone/WhatsApp] · [seu e-mail]

---

## E-mail 2 — AMEP (linhas metropolitanas)

**Para:** transportes.ouvidoria@amep.pr.gov.br
**Cc:** ouvidoria@amep.pr.gov.br
**Assunto:** Pedido de dados abertos do transporte metropolitano (GTFS e GTFS-Realtime) para app gratuito

> Olá, tudo bem?
>
> Meu nome é [seu nome] e moro em [cidade/bairro]. Estou desenvolvendo, por conta própria e
> **sem fins lucrativos**, um aplicativo gratuito que calcula a melhor rota de ônibus entre
> dois pontos na Grande Curitiba, ajudando o passageiro a perder menos tempo nas baldeações
> entre terminais. Não tem anúncio, não pede cadastro e o código é aberto:
>
> - Código-fonte: https://github.com/mmbrosium/onibus-curitiba
> - App: https://mmbrosium.github.io/onibus-curitiba/
>
> Hoje ele funciona com as linhas da URBS (GTFS oficial). Gostaria muito de incluir as
> **linhas metropolitanas**, que fazem falta pra quem mora ou trabalha na região. Por isso,
> peço que a AMEP disponibilize, no formato que for mais fácil:
>
> 1. **GTFS** do transporte metropolitano (ou, se não houver, linhas, pontos de parada com
>    coordenadas, itinerários e quadros de horários — planilha ou CSV já ajuda muito);
> 2. **Integração**: em quais terminais cada linha integra e quais aceitam o cartão
>    **Metrocard** e o cartão URBS, com as tarifas;
> 3. **Posição da frota em tempo real**, de preferência em **GTFS-Realtime**, ou a forma de
>    acesso aos dados de GPS dos ônibus metropolitanos (ou, ao menos, o histórico, pra
>    estimar o tempo real de viagem em cada horário).
>
> **Em troca, me comprometo a:** citar a AMEP como fonte em todas as telas; não vender os
> dados nem usá-los com publicidade; avisar quando um horário for estimado; respeitar os
> limites de uso que vocês definirem; e **devolver os erros que eu encontrar nos dados**. Se
> for melhor para vocês, formalizo num termo de uso simples ou num Acordo de Cooperação
> Técnica, sem custo para nenhum dos lados.
>
> Também gostaria muito de **mostrar o app numa conversa rápida** (uns 20 minutos, online ou
> presencial), no dia e horário que for melhor. A apresentação do projeto, com objetivos e
> perguntas frequentes, está aqui:
> https://github.com/mmbrosium/onibus-curitiba/blob/main/docs/apresentacao.md
>
> Se este não for o setor certo, agradeço se puderem encaminhar ou indicar o responsável.
>
> Muito obrigado pela atenção!
>
> [seu nome]
> [telefone/WhatsApp] · [seu e-mail]

---

## E-mail 3 — São José dos Pinhais (Semutt)

**Para:** semutt@sjp.pr.gov.br
**Cc:** transporte.transito@sjp.pr.gov.br
**Assunto:** Pedido de dados do transporte coletivo municipal (GTFS e GPS da frota) para app gratuito

> Olá, tudo bem?
>
> Meu nome é [seu nome]. Estou desenvolvendo um aplicativo gratuito e **sem fins
> lucrativos** que calcula a melhor rota de ônibus entre dois pontos na Grande Curitiba,
> pensado pra quem depende do transporte coletivo e quer perder menos tempo esperando nos
> terminais. Não tem anúncio nem cadastro, e o código é aberto:
> https://github.com/mmbrosium/onibus-curitiba (app: https://mmbrosium.github.io/onibus-curitiba/).
>
> Gostaria de incluir as **linhas municipais de São José dos Pinhais**. A Semutt poderia
> disponibilizar, no formato que for mais prático (GTFS, planilha, CSV ou PDF):
>
> 1. **Linhas** e **itinerários**;
> 2. **Pontos de parada**, com localização se possível;
> 3. **Quadros de horários** (dia útil, sábado, domingo e feriado), incluindo o Terminal
>    Central e o Terminal Afonso Pena;
> 4. **Posição dos ônibus em tempo real** (GPS da frota), de preferência em
>    **GTFS-Realtime**, ou o contato da empresa operadora que tem esses dados.
>
> **Em troca, me comprometo a:** citar a Prefeitura de São José dos Pinhais como fonte em todas as telas; não vender os
> dados nem usá-los com publicidade; avisar quando um horário for estimado; respeitar os
> limites de uso que vocês definirem; e **devolver os erros que eu encontrar nos dados**. Se
> for melhor para vocês, formalizo num termo de uso simples ou num Acordo de Cooperação
> Técnica, sem custo para nenhum dos lados.
>
> Também gostaria muito de **mostrar o app numa conversa rápida** (uns 20 minutos, online ou
> presencial), no dia e horário que for melhor. A apresentação do projeto, com objetivos e
> perguntas frequentes, está aqui:
> https://github.com/mmbrosium/onibus-curitiba/blob/main/docs/apresentacao.md
>
> Se este não for o setor certo, agradeço se puderem encaminhar ou indicar o responsável.
>
> Muito obrigado!
>
> [seu nome]
> [telefone/WhatsApp] · [seu e-mail]

---

## E-mail 4 — Araucária (CMTC / Triar)

**Para:** novotriar@cmtc-araucaria.net *(se voltar: ouvidoria/e-SIC da Prefeitura de Araucária)*
**Assunto:** Pedido de horários, itinerários e GPS da frota do Triar para app gratuito

> Olá, tudo bem?
>
> Meu nome é [seu nome]. Estou desenvolvendo um aplicativo gratuito e **sem fins
> lucrativos** que calcula a melhor rota de ônibus entre dois pontos na Grande Curitiba,
> pensado pra quem depende do transporte coletivo e quer perder menos tempo nas baldeações.
> Não tem anúncio nem cadastro, e o código é aberto:
> https://github.com/mmbrosium/onibus-curitiba (app: https://mmbrosium.github.io/onibus-curitiba/).
>
> Gostaria de incluir as **linhas municipais de Araucária (Triar)**. Vocês poderiam
> disponibilizar, no formato que for mais prático (GTFS, planilha, CSV ou mesmo PDF):
>
> 1. **Linhas** e seus **itinerários**;
> 2. **Pontos de parada** (de preferência com localização);
> 3. **Quadros de horários** (dia útil, sábado, domingo e feriado);
> 4. **Posição dos ônibus em tempo real** (GPS da frota), de preferência em
>    **GTFS-Realtime**, ou o contato de quem tem esses dados.
>
> **Em troca, me comprometo a:** citar a CMTC/Prefeitura de Araucária como fonte em todas as telas; não vender os
> dados nem usá-los com publicidade; avisar quando um horário for estimado; respeitar os
> limites de uso que vocês definirem; e **devolver os erros que eu encontrar nos dados**. Se
> for melhor para vocês, formalizo num termo de uso simples ou num Acordo de Cooperação
> Técnica, sem custo para nenhum dos lados.
>
> Também gostaria muito de **mostrar o app numa conversa rápida** (uns 20 minutos, online ou
> presencial), no dia e horário que for melhor. A apresentação do projeto, com objetivos e
> perguntas frequentes, está aqui:
> https://github.com/mmbrosium/onibus-curitiba/blob/main/docs/apresentacao.md
>
> Se este não for o setor certo, agradeço se puderem encaminhar ou indicar o responsável.
>
> Muito obrigado!
>
> [seu nome]
> [telefone/WhatsApp] · [seu e-mail]

---

## E-mail 5 — Metrocard (cartão metropolitano)

**Para:** sac@cartaometrocard.com.br
**Assunto:** Linhas, integração e GPS da frota do Metrocard para app gratuito

> Olá, tudo bem?
>
> Meu nome é [seu nome]. Estou desenvolvendo um aplicativo gratuito e **sem fins
> lucrativos** que mostra as melhores rotas de ônibus na Grande Curitiba
> (https://mmbrosium.github.io/onibus-curitiba/, código aberto em
> https://github.com/mmbrosium/onibus-curitiba). Ele não tem anúncio nem cadastro.
>
> Quero que o app mostre ao passageiro **quando dá pra usar o Metrocard** e **onde a
> integração é gratuita**, pra ele não pagar passagem a mais sem saber, e que mostre os
> ônibus metropolitanos **chegando em tempo real**. Por isso, gostaria de saber se vocês
> podem me enviar ou indicar onde encontrar:
>
> 1. A lista de **linhas que aceitam o Metrocard**;
> 2. As **regras de integração** (terminais integrados, integração temporal, se houver, e
>    tarifas);
> 3. Os dados de **localização dos ônibus em tempo real** (GPS da frota), de preferência em
>    **GTFS-Realtime** — ou, se isso fica com a AMEP ou com as empresas operadoras, o
>    contato certo.
>
> **Em troca, me comprometo a:** citar a Metrocard como fonte em todas as telas; não vender os
> dados nem usá-los com publicidade; avisar quando um horário for estimado; respeitar os
> limites de uso que vocês definirem; e **devolver os erros que eu encontrar nos dados**. Se
> for melhor para vocês, formalizo num termo de uso simples ou num Acordo de Cooperação
> Técnica, sem custo para nenhum dos lados.
>
> Também gostaria muito de **mostrar o app numa conversa rápida** (uns 20 minutos, online ou
> presencial), no dia e horário que for melhor. A apresentação do projeto, com objetivos e
> perguntas frequentes, está aqui:
> https://github.com/mmbrosium/onibus-curitiba/blob/main/docs/apresentacao.md
>
> Se este não for o setor certo, agradeço se puderem encaminhar ou indicar o responsável.
>
> Obrigado!
>
> [seu nome]
> [telefone/WhatsApp] · [seu e-mail]

---

## Texto da LAI (URBS e AMEP — mesmo texto, troque o órgão)

**Órgão:** [URBS – Urbanização de Curitiba S.A.] *ou* [AMEP – Agência de Assuntos Metropolitanos do Paraná]
**Resumo/assunto:** Dados do transporte coletivo em formato aberto (GTFS e GTFS-Realtime)

> Com base na Lei nº 12.527/2011 (Lei de Acesso à Informação), solicito:
>
> 1. Os dados do transporte coletivo sob responsabilidade deste órgão em **formato aberto**,
>    preferencialmente **GTFS**: linhas, pontos de parada com coordenadas, itinerários,
>    quadros de horários e regras de integração e tarifa (incluindo, no caso da AMEP, as
>    linhas que aceitam o cartão Metrocard);
> 2. Informação sobre a existência de **feed de posição dos veículos em tempo real**
>    (preferencialmente **GTFS-Realtime**) ou outro serviço de dados de GPS da frota, e como
>    um cidadão pode obter acesso a ele (endereço, credencial, termo de uso);
> 3. Caso não seja possível fornecer o tempo real, o **histórico de posições GPS** da frota
>    dos últimos 30 dias, em arquivo (CSV ou JSON).
>
> Os dados serão usados em um aplicativo gratuito, sem fins lucrativos e de código aberto
> (https://github.com/mmbrosium/onibus-curitiba), que informa rotas e horários aos
> passageiros, com citação da fonte.
>
> Peço resposta em meio digital, pelo e-mail cadastrado.

---

## Acompanhamento

| Quem | E-mail enviado | LAI aberta | Protocolo | Reiterado | Resposta |
|---|---|---|---|---|---|
| URBS | | | | | |
| AMEP | | | | | |
| São José dos Pinhais (Semutt) | | — | | | |
| Araucária (CMTC) | | — | | | |
| Metrocard | | — (via AMEP) | | | |

**Ainda faltam** (mesmo modelo do E-mail 3, pela ouvidoria/e-SIC da prefeitura), quando der:
Campo Largo, Colombo, Fazenda Rio Grande, Pinhais, Almirante Tamandaré. As linhas
*metropolitanas* dessas cidades já estão no pedido da AMEP.
