# Configurar o "Fale com a gente"

As mensagens do app (ideia, algo errado, elogio) vão pra onde estiver configurado em
`dados/contato.json`. Enquanto estiver vazio, o app abre o GitHub com o texto preenchido
(e aí a pessoa precisa de conta lá — quase ninguém tem).

## Opção 1 — Google Forms (recomendado)
Grátis, sem limite, as respostas caem numa planilha e dá pra ligar aviso por e-mail.

1. Use uma conta Google **do projeto** (não a pessoal, se quiser separar).
2. Em forms.google.com, crie um formulário com 4 perguntas de **resposta curta / parágrafo**,
   nesta ordem: `Tipo`, `Mensagem` (parágrafo), `Contato`, `Info`. Nenhuma obrigatória.
3. Em Configurações → Respostas: **desligue** "Coletar e-mails" e "Limitar a 1 resposta"
   (senão pede login e o envio do app falha).
4. Menu ⋮ → **"Gerar link preenchido"**, escreva qualquer coisa em cada campo, "Obter link",
   copie e mande o link pro Claude (ou siga o passo 5).
5. No link aparecem `entry.123456=...` — um número por pergunta. Preencha `dados/contato.json`:
   ```json
   "google": { "url": "https://docs.google.com/forms/d/e/<ID>/formResponse",
               "campos": { "tipo": "entry.111", "texto": "entry.222", "contato": "entry.333", "info": "entry.444" } }
   ```
   (a url é a do formulário trocando `viewform` por `formResponse`).
6. Aba Respostas → ícone da planilha: as mensagens vão chegando lá. Pra receber e-mail a cada
   resposta: ⋮ → "Receber notificações por e-mail para novas respostas".

## Opção 2 — Formspree
Cria conta em formspree.io, cria um form e copia o endereço `https://formspree.io/f/xxxx` pro
campo `"form"`. Avisa por e-mail. Grátis até 50 mensagens por mês.

## Teste
Abra o app → Início → "Tem uma ideia ou achou um erro?" → escreva → Enviar. Deve aparecer
"Recebido, valeu!" e a resposta aparecer na planilha/Formspree.
