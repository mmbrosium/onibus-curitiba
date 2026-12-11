# Região metropolitana (AMEP/Metrocard) e tempo real — o que existe hoje

Levantamento feito em 11/12/2026. Serve de base pro "plano B" (fazer sem esperar os órgãos)
e pra conversa com a AMEP/URBS (`docs/emails-sistemas.md`).

## 1. Linhas metropolitanas (AMEP)

### O que a AMEP publica
- Página **Linhas e horários**: <https://www.amep.pr.gov.br/linhasehorarios>
  (o endereço antigo `/Pagina/Linhas-e-Horarios-dos-Onibus-Metropolitanos` redireciona pra ela).
- Organizada por município (Agudos do Sul, Almirante Tamandaré, Araucária, Balsa Nova,
  Bocaiúva do Sul, Campina Grande do Sul, Campo Largo, Campo Magro, Colombo, Fazenda Rio Grande,
  Pinhais, São José dos Pinhais…), com **~400 PDFs**: um por linha e tipo de dia
  (DU = dias úteis, SÁB, DOM). Nome do arquivo = código + nome da linha + tipo de dia + data
  de vigência, ex.: `E73-CTBA-JD. CRUZEIRO (Horarios DU 02.05.23).pdf`.
- Aviso em todas as páginas: *"Os horários poderão ser alterados sem aviso prévio"*.
- Muitos PDFs têm vigência antiga (2020–2023). Não dá pra saber pelo site se continuam valendo.

### Como o PDF vem
- É PDF de texto (não é imagem escaneada): `pdftotext -layout` extrai.
- Traz só os **horários de saída** de cada ponta (ex.: "SAÍDA: JD. CRUZEIRO" e
  "SAÍDA: T. GUADALUPE").
- A tabela vem com **colunas sobrepostas**: aparecem pedaços soltos como `00:00` e `:25`.
  Um conversor automático precisa de regra por modelo de PDF e **conferência humana** de cada
  linha.
- **Não traz itinerário nem pontos** (nem nomes nem coordenadas).

### Plano B (sem dados da AMEP)
1. **Horários**: baixar os PDFs (script), extrair com `pdftotext -layout`, gerar um CSV por
   linha/sentido/tipo de dia e **revisar à mão**. Depois converter pra GTFS (`trips` com saída
   na ponta + tempos de trecho estimados, igual ao modo "Somente Papel" da URBS).
2. **Itinerário**: usar as relações de ônibus do **OpenStreetMap** (`route=bus`) na RMC, via
   Overpass. Precisa ver quantas linhas metropolitanas estão mapeadas e se estão atualizadas.
   Esta sessão não conseguiu consultar: a rede do ambiente derruba consultas longas ao Overpass.
   Rodar numa GitHub Action ou no PC:
   ```
   [out:json][timeout:100];
   rel["type"="route"]["route"="bus"](-25.75,-49.65,-25.15,-48.95);
   out tags;
   ```
   Onde faltar: traçar à mão no OSM. Isso também melhora o mapa pra todo mundo.
3. **Integração**: os terminais metropolitanos (Guadalupe, Pinhais, Araucária…) viram
   estações onde a baldeação com a URBS acontece, com a regra de tarifa do Metrocard.

**Começar por uma cidade** (Araucária ou São José dos Pinhais, que o criador quer) pra validar
o processo antes de fazer as ~400.

### Plano A (o ideal)
Pedir à AMEP o GTFS ou a base das linhas (itinerário + pontos + horários). Ver o e-mail em
`docs/emails-sistemas.md`.

## 2. Tempo real

| Fonte | Situação |
|---|---|
| **WebService da URBS** (posição dos ônibus) | Precisa de credencial. Pedido em `docs/pedido-acesso-dados.md`. É o caminho oficial. |
| **GPS histórico (dados abertos C3SL/UFPR)** | Livre, sem chave, mas o arquivo diário sai no dia seguinte (D-1). **Já usamos** pra medir os tempos reais de trecho (`extrator/extrair_gps.py`). Não serve pra "onde está o ônibus agora". |
| **Site da URBS** | Responde **403** a acessos automatizados. Não vamos raspar o site (combinado: diplomacia com os órgãos). |
| **Feed socket.io citado no TabNews** | Não verificado. Precisa do link do post. Só usar se for público **e** permitido pelo dono; se for um endpoint interno do site, a URBS precisa autorizar primeiro. |

### Enquanto o tempo real não vem
- O app usa a tabela oficial + **tempos medidos pelo GPS** dos últimos dias úteis. O erro
  mediano do tempo de trecho caiu de 16,4% (só tabela) pra 8,6%, num dia separado pra teste.
- O **guia ao vivo** usa o GPS do celular da própria pessoa pra saber onde ela está ("desça no
  próximo ponto"). Isso não depende da URBS.
- Próximo passo possível: atraso típico por linha e faixa de horário (do mesmo histórico),
  pra dizer "essa linha costuma atrasar ~4 min nesse horário".
