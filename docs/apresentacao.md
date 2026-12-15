# Ônibus Curitiba — apresentação do projeto

> Material para conversar com órgãos de transporte (URBS, AMEP, prefeituras da RMC,
> Metrocard, operadoras) e possíveis parceiros (UFPR, comunidade). Use como roteiro de
> reunião, anexo de e-mail ou base para slides. A segunda metade tem as **perguntas e
> objeções mais prováveis, com resposta**.

---

## Em uma frase

Um aplicativo **gratuito, sem anúncio e de código aberto** que mostra ao passageiro da
Grande Curitiba a melhor forma de chegar de A até B **andando menos e esperando menos nos
terminais**, feito em Curitiba e para Curitiba.

## O problema

- Quem depende de ônibus perde muito tempo **esperando em terminal** sem saber se valia mais
  pegar outra combinação de linhas.
- Os apps genéricos (feitos para o mundo todo) muitas vezes sugerem **caminhadas longas** até
  um terminal quando há um alimentador passando na porta, não entendem bem a lógica
  **terminal / tubo / integração** da RIT e empurram anúncio, cadastro e "baixe o app".
- As informações estão espalhadas: URBS, AMEP, Metrocard e cada prefeitura da região têm o
  seu canal, e o passageiro metropolitano fica no meio.

## A solução

Um app pensado para a **Rede Integrada de Transporte**:

| O que faz | Por que importa |
|---|---|
| Rota de A até B com até 3 ônibus | Considera integração em terminal e tubo (1 passagem) |
| Prioriza **ônibus na porta** em vez de caminhada (padrão), com opção "mais rápido" e "menos baldeações" | Respeita quem tem dificuldade de locomoção, carrega peso, anda com criança |
| Mostra a **espera em cada terminal** e "pega a que vier" (outras linhas que fazem o mesmo trecho) | Reduz tempo parado |
| Aba **Linhas**: traçado, saídas do dia e paradas com horário | Substitui o "papel" do terminal |
| **Ponto de encontro**: acha o lugar mais justo para 2 a 6 pessoas se encontrarem de ônibus | Uso social do transporte |
| Funciona no **celular e no PC**, instala como app e **funciona sem internet** com os horários guardados | Acessível para quem tem plano de dados limitado |
| **Sem cadastro**: nada sai do aparelho do usuário | Zero coleta de dados pessoais (LGPD) |

**Hoje já funciona** com os dados abertos da URBS (GTFS): 307 linhas, mais de 7 mil pontos e
185 terminais e estações-tubo.
Link: https://mmbrosium.github.io/onibus-curitiba/ · Código: https://github.com/mmbrosium/onibus-curitiba

## Por que código aberto

- **Transparência:** qualquer pessoa (inclusive o órgão) vê exatamente o que o app faz com os
  dados.
- **Continuidade:** se o autor parar, qualquer um pode continuar (fazer um *fork*). O
  investimento de dados do órgão nunca fica preso a uma empresa.
- **Reaproveitamento:** o próprio órgão, uma universidade ou outra cidade podem usar o código
  sem pagar nada.

## Como se sustenta

- O app é e continuará **100% gratuito, sem anúncio e sem recurso pago**.
- Quem quiser pode **apoiar voluntariamente** (doação). O apoio dá só itens **cosméticos**
  (tema de cores, selo de apoiador), nunca vantagem de uso. As doações pagam hospedagem e
  desenvolvimento.
- **Os dados públicos não são vendidos, revendidos nem usados para publicidade.**

## O que pedimos

Em ordem de importância (qualquer item já ajuda; aceitamos o formato que for mais fácil para
o órgão: GTFS, planilha, CSV, PDF):

1. **Horários, linhas, itinerários e pontos** (ideal: **GTFS**).
2. **Regras de integração e tarifa** (onde integra, quais cartões valem).
3. **Posição da frota em tempo real** (ideal: **GTFS-Realtime**, o mesmo padrão que Google
   Maps e Moovit consomem) — ou o histórico de GPS, para calcular tempos reais por horário.
4. **Um contato técnico** para tirar dúvidas e avisar de erros nos dados.

## O que oferecemos em troca (contrapartidas)

- **Citação da fonte** em todas as telas que usam os dados do órgão.
- **Aviso claro** de que horários estimados não são oficiais.
- **Relatório de erros nos dados** (pontos fora do lugar, horários inconsistentes, linhas sem
  categoria — o GTFS atual, por exemplo, não informa se a linha é troncal, ligeirinho etc.).
- **Código livre** para o órgão usar, inclusive em painéis e totens.
- **Sem coleta de dados pessoais** e sem publicidade.
- Respeito aos **limites de uso** e termos que o órgão definir.
- Disponibilidade para **apresentar o app** à equipe e ajustar o que for pedido.

## Proposta de formalização (se o órgão preferir)

**Acordo de Cooperação Técnica sem repasse de recursos**, ou simples **termo de uso dos
dados**, contendo: quais dados, formato, frequência de atualização, obrigação de citar a
fonte e de não comercializar, e canal de contato. Nenhum custo para nenhum dos lados.

## Próximos passos do projeto

1. Linhas **metropolitanas** (AMEP/Metrocard) e municipais da RMC (Araucária, SJP…).
2. **Tempos reais por horário** a partir do histórico de GPS já publicado pela URBS.
3. **Ônibus em tempo real** no mapa (quando houver acesso).
4. Outras cidades (São Paulo como próximo grande alvo), com o mesmo código.

---

## Roteiro de reunião (20 minutos)

1. **(2 min) Quem sou e por que fiz:** passageiro, uso todo dia, vi um problema e trouxe uma
   solução pronta, não um pedido vazio.
2. **(6 min) Demonstração ao vivo no celular:** uma rota com terminal (mostrar a espera e o
   "pega a que vier"), a aba Linhas e o ponto de encontro.
3. **(3 min) Princípios:** gratuito, sem anúncio, sem coleta de dados, código aberto.
4. **(4 min) O pedido:** o que precisamos (lista acima) e o que oferecemos em troca.
5. **(5 min) Perguntas** e definição de **um próximo passo concreto** (contato técnico, envio
   de arquivo, nova reunião, minuta de termo).

Levar: o app aberto no celular (com internet e também já instalado, para mostrar offline),
esta página impressa ou em PDF e uma lista curta de erros encontrados nos dados do órgão
(mostra que o projeto agrega valor).

---

## Perguntas e objeções prováveis (com resposta)

**"Já existe o app oficial (Curitiba 156) e o Moovit."**
> Ótimo, e o objetivo não é substituir canal oficial. O 156 é excelente para serviços da
> Prefeitura e para ver o ônibus no mapa; o nosso foco é outro: **calcular a melhor
> combinação de linhas** com integração, priorizando menos caminhada e menos espera. O Moovit
> é global e comercial (anúncios, coleta de dados). Mais opções boas para o passageiro
> aumentam o uso do transporte coletivo, que é o interesse do órgão.

**"Quem é você? Qual empresa?"**
> Sou um cidadão, passageiro, desenvolvendo por conta própria e sem fins lucrativos. Não há
> empresa por trás e, por isso, não há interesse comercial nos dados. Tudo é público no
> GitHub.

**"Vocês vão lucrar com os nossos dados?"**
> Não. Não há anúncio, venda de dados nem recurso pago. Existe só a opção de o usuário doar
> voluntariamente para cobrir hospedagem, com recompensa apenas cosmética. Isso pode constar
> no termo de uso, se o órgão quiser.

**"Por que daríamos de graça, se poderíamos cobrar?"**
> Informação ao usuário é um **direito do passageiro** previsto na Política Nacional de
> Mobilidade Urbana (Lei 12.587/2012), e o transporte é serviço público. Os principais
> agregadores (Google, Moovit) recebem esses dados sem custo, porque passageiro bem
> informado usa mais o sistema e reclama menos. Curitiba, inclusive, **já publica** a tabela
> horária e o histórico de GPS como dados abertos: o pedido é coerente com o que a cidade já
> faz.

**"E se o app mostrar horário errado e o passageiro reclamar conosco?"**
> O app marca claramente o que é estimado (~) e cita a fonte. Erros do app são de
> responsabilidade do app, e isso pode ficar escrito no termo. Além disso, quanto melhores os
> dados recebidos, menos estimativa e menos erro, e nós devolvemos os erros que encontrarmos
> nos dados do órgão.

**"Dar o GPS em tempo real é um risco de segurança."**
> O pedido é a posição pública do ônibus (a mesma que o 156 e o Moovit já mostram), sem dado
> de motorista, passageiro ou bilhetagem. Pode ser com atraso de 30 a 60 segundos e com os
> limites de requisição que o órgão definir. A credencial fica num servidor, nunca exposta no
> navegador.

**"Isso vai sobrecarregar nossos servidores."**
> Não: o app não consulta o órgão a cada usuário. Um único processo baixa os dados em
> intervalos definidos (ex.: a cada 30–60 s para o tempo real, uma vez por semana para
> horários) e distribui a cópia. Para o órgão, é um cliente só.

**"Esses dados são da concessionária/operadora, não nossos."**
> Entendido. Pode nos indicar o contato na operadora? E, se possível, autorizar formalmente
> o compartilhamento, já que o serviço é concedido pelo poder público.

**"Não temos GTFS nem GTFS-Realtime."**
> Sem problema: aceitamos planilha, CSV ou mesmo o PDF dos quadros de horário, e nós
> convertemos para GTFS. Se for útil, entregamos o GTFS gerado de volta para o órgão usar
> (ex.: para publicar no Google Maps).

**"Precisamos passar pelo jurídico / isso exige contrato."**
> Perfeito. Sugerimos um termo de uso simples ou um Acordo de Cooperação Técnica sem repasse
> de recursos. Podemos enviar uma minuta para facilitar. Enquanto isso, conseguimos começar
> pelos dados que já são públicos.

**"E a LGPD? O app coleta dados dos usuários?"**
> Hoje não coleta nada: não há cadastro, e endereços salvos (casa, trabalho) ficam só no
> aparelho. Se um dia houver login para sincronizar entre aparelhos, será opcional, com
> política de privacidade e coleta mínima.

**"Qual a garantia de continuidade? É uma pessoa só."**
> Justamente por isso o código é aberto: qualquer pessoa, universidade ou o próprio órgão
> pode continuar o projeto. Os dados e o código nunca ficam presos a uma empresa.

**"Podemos usar o app/código para nós?"**
> Sim, essa é a ideia do código aberto. Ficamos felizes em ajudar.

**"Vocês vão usar nossa marca/logotipo?"**
> Não, sem autorização. Só citamos o nome do órgão como fonte dos dados.

**"Agora não é o momento / não temos equipe para isso."**
> Entendo. Qual seria o caminho mais simples para vocês: um arquivo enviado uma vez por mês?
> Um contato técnico para dúvidas? Podemos retomar em uma data que preferirem?

---

## Se a resposta for "não" (ou silêncio)

1. **Agradecer e perguntar o que faltaria** para virar "sim" (formato, termo, autorização).
2. **Seguir com o que já é público** (GTFS e histórico de GPS da URBS, PDFs de horário) e
   voltar quando o app tiver mais usuários: uso real é o melhor argumento.
3. **Buscar apoio:** universidade (UFPR, que já espelha os dados da URBS), comunidade de dados
   abertos, área de inovação da Prefeitura, vereadores ligados à mobilidade.
4. **Pedido formal pela Lei de Acesso à Informação** (LAI) como último recurso, com o mesmo
   tom cordial: é o canal oficial com prazo, não um confronto.
