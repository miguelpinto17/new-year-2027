# NYE Party Hub

Dez jogos para a Passagem de Ano 2026/2027. O PC ligado à TV mostra tudo e um telemóvel serve de comando. Cada pessoa usa o seu telemóvel para votar, apostar, responder ao quiz e ver palavras secretas. Só o Quem Sabe, Sabe e o Quem Me Conhece precisam mesmo dos telemóveis; nos outros há sempre alternativa na TV ou em voz alta.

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
| 1 a 9 e 0 | Escolher jogo no menu |
| F | Acabar já o Quem Me Conhece, entre pessoas |
| P / S | Pausa / Saltar |
| D | Dar 30 segundos de defesa ao mais votado (Mais Provável) |
| M ou Esc | Voltar ao menu |
| C | Mostrar os códigos para ligar telemóveis (no início e no menu) |
| P | No menu: prémios da noite, contados a partir dos votos, do quiz e das apostas. Depois da meia-noite, e de abertas as previsões, o botão fica amarelo |
| O | No menu: previsões para 2027 (escrever a partir das 23h20, abrir depois da meia-noite) |
| R | No menu: roda dos castigos para uma pessoa ao acaso |
| U | No menu: duelo entre duas pessoas ao acaso |
| X | Jogar sem telemóvel, passando o PC (Palavras e Impostor) |

**Jogo das Palavras:** cada pessoa lê o QR code, escreve o nome e as suas palavras. No ecrã ou no comando escolhes quantas palavras cada um escreve (1 a 10) e o tamanho dos grupos (2, 3 ou 4). O site sorteia os grupos e a ordem de quem explica. As três rondas usam as mesmas palavras: descrição, mímica e uma só palavra. Cada turno dura 1 minuto. Não há opção de passar: a palavra fica até o grupo acertar ou acabar o tempo, e nesse caso volta ao monte.

**Quem Me Conhece:** cada pessoa responde no telemóvel a 8 perguntas sobre si (6 gerais, 1 sobre ex, traições e copos e 1 sobre sexo), escolhendo uma opção ou escrevendo outra. Até 15 pessoas, ninguém recebe uma pergunta que já saiu a outra. Pode trocar uma pergunta de que não goste. Depois a TV faz um quiz sobre cada pessoa: a resposta verdadeira e três erradas da mesma lista. Quem respondeu a menos de 3 não tem ronda. Cada resposta certa vale 100 pontos, mais até 50 pela rapidez (os primeiros 2 segundos valem o mesmo para todos); cada errada tira 50; não responder vale 0. Assim, responder ao calhas dá zero em média. Nas perguntas sobre si, cada um recebe a média que faz nas outras. Pode acabar-se depois de qualquer pessoa.

**Duelos surpresa:** de 5 em 5 a 9 em 9 minutos, entre cartas ou rondas, a TV interrompe e chama duas pessoas com telemóvel ligado para um minijogo de segundos. Assim que o duelo aparece, os outros têm 15 segundos para votar em quem vai ganhar; depois a TV mostra quantos votos tem cada um e de quem são. Quem falhar a aposta bebe 1 gole. Quem perder o duelo vai à roda dos castigos (num empate, os dois cumprem um penálti), e o jogo continua onde estava. Desligam-se em Duelos surpresa, no ecrã do grupo.

**Desafia alguém:** botão no telemóvel. Escreve-se o desafio, escolhe-se uma ou duas pessoas e o preço da derrota, e aparece logo na TV (ou na próxima pausa, se houver uma pergunta ou um turno a decorrer). No fim, o grupo vota em quem ganhou. Quem for desafiado pode recusar, mas paga. Se só houver uma pessoa desafiada e ela conseguir, paga quem desafiou. No modo **Quais são as hipóteses?**, a pessoa desafiada escolhe o limite (de 2 a 100), os dois escolhem um número em segredo e a TV mostra-os ao mesmo tempo: se forem iguais, tem de o fazer. Desliga-se em Desafios e missões.

**Missão secreta:** botão no telemóvel. Escolhe-se uma pessoa e escreve-se o que ela tem de fazer sem ninguém reparar. Só ela a vê e tem 20 minutos. Quando carregar em Já fiz, a TV pergunta na próxima pausa quem reparou. Se ninguém reparou, paga quem mandou. Quem disser que reparou tem de explicar o quê, e quem mandou a missão decide se acertou. Se for descoberta, recusar ou deixar passar o tempo, paga a pessoa que recebeu a missão.

**Roda dos castigos:** quem perde um duelo gira-a no seu telemóvel. No Mais Provável, cerca de uma em cada três vezes, o mais votado também lá vai, em vez de beber 2 goles. No menu, o botão Roda (tecla R) escolhe uma pessoa ao acaso. Desliga-se no ecrã do grupo.

**Previsões para 2027:** a partir das 23h20, quando um jogo acaba, a TV avisa que é hora de escrever previsões. Cada pessoa escreve até 2, sobre alguém do grupo. Ficam fechadas até à meia-noite. Depois abrem-se uma a uma e o grupo vota em quem as escreveu.

**Jogar e comandar no mesmo telemóvel:** no PC, em Ligar telemóveis, escolhe-se uma palavra-passe. No telemóvel, entra-se para jogar, toca-se no emoji do topo e escreve-se a palavra-passe. O código Para comandar também a pede. Sem palavra-passe definida, nenhum telemóvel comanda. O telemóvel que a escreveu fica lembrado até a palavra-passe mudar ou outro a escrever. Só o PC a guarda e cada pessoa tem 5 tentativas.

**Caixa de frases:** o Eu Nunca, o Mais Provável e a Surpresa começam com 1 minuto para toda a gente escrever frases no telemóvel (até 3 à espera por jogo). Saem a meio das outras, uma só vez e sem dizer quem as escreveu. Quem comanda pode começar logo ou saltar uma frase. Sem telemóveis ligados, o jogo começa logo na primeira carta.

**Quem cria e quem apaga:** as salas só se criam no PC; um telemóvel só entra com o código. Enquanto um telemóvel comanda, só ele tira pessoas ou começa do zero (separador Grupo). No PC, com palavra-passe guardada, começar do zero também a pede.

**Como uma app:** no Android, o telemóvel mostra um botão para instalar (ou usa-se o menu do browser, em Adicionar ao ecrã principal). No iPhone, é no Safari: Partilhar, Adicionar ao ecrã principal, e depois escreve-se o código da TV ao abrir pelo ícone.

**Depois de publicar uma versão nova:** atualiza a página da TV com Ctrl+F5. Se te esqueceres, os telemóveis avisam. Quem mudar o que a TV envia aos telemóveis tem de subir `VERSAO` em `src/net/protocol.ts`.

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
| `maisProvavel.json` | Completam "Quem tem mais probabilidade de...?" |
| `conhecer.json` | `p` pergunta feita à própria pessoa, `o` 8 opções, `q: 1` se for sobre sexo, `q: 2` se for sobre ex, traições e copos. Depois de mudar a lista, sobe `VERSAO` em `src/net/protocol.ts` |
| `quiz.json` | `d` dificuldade (0 a 2), `p` pergunta, `o` 4 opções, `c` posição da certa (0 a 3) |
| `factoOuTreta.json` | `t` afirmação, `v` verdadeira ou falsa, `e` explicação |
| `impostor.json` | Palavras por tema |
| `missoes.json` | Ideias para as missões secretas |
| `hipoteses.json` | Ideias para o “Quais são as hipóteses de…?” |
| `desafios.json` | Desafios do modo sem álcool |
