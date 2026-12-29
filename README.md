# NYE Party Hub

Nove jogos para a Passagem de Ano 2026/2027. O PC ligado à TV mostra tudo e um telemóvel serve de comando. Cada pessoa usa o seu telemóvel para votar, apostar, responder ao quiz e ver palavras secretas. Só o quiz (Quem Sabe, Sabe) precisa mesmo dos telemóveis; nos outros há sempre alternativa na TV ou em voz alta.

## Experimentar no PC

Precisas do [Node.js](https://nodejs.org) 22 ou mais recente.

```
npm install
npm run dev
```

Para os telemóveis conseguirem entrar, abre no PC o endereço "Network" que aparece no terminal (por exemplo `http://192.168.1.20:5173`) e não o `localhost`.

## Publicar no GitHub Pages

1. Cria um repositório no GitHub (público, para o Pages ser grátis) e envia o projeto para o ramo `main`:
   ```
   git init -b main
   git add .
   git commit -m "NYE Party Hub"
   git remote add origin https://github.com/miguelpinto17/new-year-2027.git
   git push -u origin main
   ```
2. No repositório, abre **Settings > Pages** e em **Source** escolhe **GitHub Actions**. Só se faz uma vez.
3. Se a primeira publicação falhou por o passo 2 ainda não estar feito, abre **Actions** e carrega em **Re-run jobs**.

O site fica em `https://miguelpinto17.github.io/new-year-2027/`. A partir daí, cada `git push` publica a nova versão.

## Na noite

1. No PC da TV, abre o site e carrega em **Começar a festa**. Põe o browser em ecrã inteiro (F11).
2. Junta os nomes e escolhe um jogo. Não é preciso ler nenhum código para começar.
3. Quando quiserem usar telemóveis, carrega em **Ligar telemóveis** (tecla C). Aparecem dois códigos: um para cada pessoa jogar no seu telemóvel e outro para quem vai comandar a TV. O Jogo das Palavras e o Impostor mostram o código sozinhos.

No telemóvel, os seis emojis ao fundo do ecrã voam na TV com o nome de quem os mandou.

| Tecla no PC | O que faz |
|---|---|
| Espaço | Ação principal |
| 1 a 9 | Escolher jogo no menu |
| P / S | Pausa / Saltar |
| D | Dar 30 segundos de defesa ao mais votado (Mais Provável) |
| M ou Esc | Voltar ao menu |
| C | Mostrar os códigos para ligar telemóveis (no início e no menu) |
| P | No menu: prémios da noite, contados a partir dos votos, do quiz e das apostas. Na última hora do ano o botão fica amarelo |
| U | No menu: duelo entre duas pessoas ao acaso |
| X | Jogar sem telemóvel, passando o PC (Palavras e Impostor) |

**Jogo das Palavras:** cada pessoa lê o QR code, escreve o nome e as suas palavras. No ecrã ou no comando escolhes quantas palavras cada um escreve (1 a 10) e o tamanho dos grupos (2, 3 ou 4). O site sorteia os grupos e a ordem de quem explica. As três rondas usam as mesmas palavras: descrever, mímica e uma só palavra. Cada turno dura 1 minuto. Não há opção de passar: a palavra fica até o grupo acertar ou acabar o tempo, e nesse caso volta ao monte.

**Duelos surpresa:** de 5 em 5 a 9 em 9 minutos, entre cartas ou rondas, a TV interrompe e chama duas pessoas com telemóvel ligado para um minijogo de segundos. Quem perder leva penálti, e o jogo continua onde estava. Desligam-se em Duelos surpresa, no ecrã do grupo.

**Desafia alguém:** botão no telemóvel. Escreve-se o desafio, escolhe-se uma ou duas pessoas e o preço da derrota, e aparece logo na TV (ou na próxima pausa, se houver uma pergunta ou um turno a decorrer). No fim, o grupo vota em quem ganhou. Quem for desafiado pode recusar, mas paga. Se só houver uma pessoa desafiada e ela conseguir, paga quem desafiou. Desliga-se em Desafios do grupo.

**Jogar e comandar no mesmo telemóvel:** no PC, em Ligar telemóveis, escolhe-se uma passe. No telemóvel, entra-se para jogar, toca-se no emoji do topo e escreve-se a passe. O código Para comandar também a pede. Sem passe definida, nenhum telemóvel comanda. O telemóvel que a escreveu fica lembrado até a passe mudar ou outro a escrever. Só o PC a guarda e cada pessoa tem 5 tentativas.

**Caixa de frases:** o Eu Nunca, o Mais Provável e a Surpresa começam com 1 minuto para toda a gente escrever frases no telemóvel (até 3 à espera por jogo). Saem a meio das outras, uma só vez e sem dizer quem as escreveu. Quem comanda pode começar logo ou saltar uma frase. Sem telemóveis ligados, o jogo começa logo na primeira carta.

**Quem cria e quem apaga:** as salas só se criam no PC; um telemóvel só entra com o código. Enquanto um telemóvel comanda, só ele tira pessoas ou começa do zero (separador Grupo). No PC, com passe guardada, começar do zero também a pede.

**Emoji de cada um:** toca-se no emoji, no topo do telemóvel, para o trocar. Não há dois iguais.

**Isto ou Aquilo e Mais Provável:** cada um vota no seu telemóvel. Os votos só aparecem quando todos os telemóveis ligados votarem, ou quando alguém carregar em Mostrar.

**Quem Sabe, Sabe:** dez perguntas, das fáceis (100 pontos) às difíceis (300). Uma resposta certa vale entre metade e o valor inteiro, conforme a rapidez. Uma errada tira metade do valor. Não responder não tira nada.

Deixa o separador da TV aberto. Se o fechares sem querer, volta a abrir o site e carrega em **Continuar a noite**.

**Se os telemóveis não ligarem:** põe tudo no mesmo Wi-Fi, ou experimenta os dados móveis. O site tenta primeiro a ligação direta (PeerJS) e, se ela não abrir em pouco mais de um segundo, passa por servidores públicos e gratuitos (EMQX e HiveMQ), com as mensagens cifradas. Todos os jogos continuam a funcionar só com o PC.

**Ensaiar a meia-noite:** acrescenta `?agora=2026-12-31T23:59:30` ao endereço, antes de `#/tv`.

## Mudar perguntas

Tudo está em `src/data/`. Depois de editar, corre `npm test` para confirmar que não há repetidos nem erros.

| Ficheiro | Formato |
|---|---|
| `euNunca.json` | Frases por nível; completam "Eu nunca..." |
| `istoOuAquilo.json` | `["opção A", "opção B"]` |
| `maisProvavel.json` | Completam "Quem é mais provável...?" |
| `quiz.json` | `d` dificuldade (0 a 2), `p` pergunta, `o` 4 opções, `c` posição da certa (0 a 3) |
| `factoOuTreta.json` | `t` afirmação, `v` verdadeira ou falsa, `e` explicação |
| `impostor.json` | Palavras por tema |
| `desafios.json` | Desafios do modo sem álcool |
