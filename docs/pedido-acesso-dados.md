# Como pedir acesso aos dados

> E-mails prontos (AMEP, Metrocard, Araucária, São José dos Pinhais, URBS) e tabela de
> contatos: [`emails-sistemas.md`](emails-sistemas.md).

## 1. Curitiba — WebService da URBS (tempo real + "fita")

**O que é:** o serviço que dá a posição dos ônibus (GPS), a tabela horária por ponto de
regulação (`getTabelaLinha`, que o `extrair_tabela.py` já sabe ler), pontos e itinerários.
Sem credencial ele responde vazio. **Não existe cadastro automático**: a URBS entrega um
login/código por pessoa, intransferível.

**Por onde pedir (faça os dois ao mesmo tempo):**
1. **E-mail** para `dadosabertos@sit.curitiba.pr.gov.br` (contato citado pela comunidade
   Code for Curitiba — pode estar desatualizado; se voltar, use o canal 2).
2. **Pedido pela Lei de Acesso à Informação (LAI)** no portal de transparência / e-SIC da
   Prefeitura de Curitiba, direcionado à **URBS**. Pela LAI eles têm **20 dias** (prorrogáveis
   por mais 10) pra responder — é o canal com prazo garantido.
3. Alternativa: protocolo presencial na sede da URBS.

**Modelo de texto (copie e ajuste):**

> Assunto: Solicitação de credencial de acesso ao WebService do Transporte Coletivo
>
> Prezados,
>
> Sou desenvolvedor(a) e estou criando um aplicativo gratuito de consulta ao transporte
> coletivo de Curitiba, que calcula rotas entre dois pontos e ajuda o usuário a reduzir o
> tempo de espera nas integrações entre terminais. O projeto usa hoje os dados abertos (GTFS)
> e é de código aberto: https://github.com/mmbrosium/onibus-curitiba
>
> Solicito a concessão de credencial (login/código) de acesso ao WebService do Transporte
> Coletivo de Curitiba, conforme a documentação "WEB-SERVICE – TRANSPORTE COLETIVO DE
> CURITIBA", para uso dos métodos de linhas, pontos, tabela horária (getTabelaLinha) e
> posição dos veículos.
>
> Comprometo-me a respeitar os termos de uso e os limites de requisição definidos pela URBS,
> a citar a URBS como fonte dos dados e a não repassar a credencial a terceiros.
>
> Nome: ______  ·  CPF: ______  ·  E-mail: ______  ·  Telefone: ______
>
> Atenciosamente,

Dicas: mande o link do repositório (mostra que é sério), diga que é sem fins lucrativos se
for o caso, e guarde o número do protocolo.

**Quando chegar:** a credencial **nunca** vai pro repositório nem pro código do navegador.
Ela fica num extrator/serviço do lado do servidor (ex.: GitHub Actions com *secret*) que
baixa os dados e publica o JSON já processado.

## 2. Curitiba — dados abertos sem chave (usar já)
- Portal: https://dadosabertos.curitiba.pr.gov.br (conjunto "Transporte Coletivo de Curitiba").
- Espelho da UFPR: https://dadosabertos.c3sl.ufpr.br/curitibaurbs/ — arquivos **diários**
  (`AAAA_MM_DD_veiculos.json.xz`, `..._linhas`, `..._pontosLinha`, `..._tabelaLinha`).
  O de veículos é o GPS do dia anterior (~20 MB/dia): dá pra calcular **tempo real de trecho
  por horário** sem credencial. **A verificar:** se os arquivos estão sendo publicados em dia.

## 3. Região metropolitana — AMEP (Metrocard)
- Horários por linha em https://www.amep.pr.gov.br ("Linhas e Horários dos Ônibus
  Metropolitanos"). Não achei GTFS público.
- Pedir via LAI ao Governo do Paraná (portal de transparência / e-SIC do Estado), dirigido à
  **AMEP**: "arquivos GTFS (ou base de linhas, pontos, itinerários e horários em formato
  aberto) do transporte coletivo metropolitano da RMC". Mesmo modelo de texto acima.
- Enquanto isso: conversor PDF/HTML → GTFS (modo "Somente Papel").

## 4. São Paulo — SPTrans (ônibus) e Metrô/CPTM
- Cadastro gratuito na área de desenvolvedores da SPTrans (sptrans.com.br/desenvolvedores):
  cria-se um "aplicativo" e recebe-se um token na hora. Dá acesso à **API Olho Vivo**
  (tempo real) e ao download do **GTFS**.
- Metrô, CPTM e EMTU: verificar se entram no GTFS da SPTrans ou em feeds próprios;
  catálogo útil: https://mobilitydatabase.org (feeds GTFS do mundo todo).
- SP exige roteador no servidor (ver `CLAUDE.md`, "Escala").
