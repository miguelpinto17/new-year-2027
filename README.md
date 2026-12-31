# NYE Party Hub

Dezassete jogos e um torneio para a Passagem de Ano 2026/2027. O PC ligado à TV mostra tudo e um telemóvel serve de comando. Cada pessoa usa o seu telemóvel para votar, apostar, responder ao quiz e ver palavras secretas. Só o Quem Sabe, Sabe, o Quem Me Conhece, a Bomba, a Dança das Cadeiras, o Salta o Laser e o Chão Falso precisam mesmo dos telemóveis; nos outros há sempre alternativa na TV ou em voz alta.

**Corrida de Cavalos em 3D:** a TV mostra a corrida como numa transmissão e cada telemóvel vê-a de cima do cavalo em que apostou (arrasta-se o dedo para olhar à volta). Só se descarrega quando há corrida. Se o aparelho não aguentar, baixa a qualidade e, em último caso, passa à corrida desenhada; no telemóvel também há o botão “Ver sem 3D”. Os cavalos são esculpidos por `scripts/modelos.mjs` e não usam modelos de terceiros.

**Jogos de toda a sala em 3D:** Puxar a Corda (dois lados à sorte, conta o ritmo), Ponte de Vidro (esquerda ou direita) e Luz Verde, Luz Vermelha (ganha o primeiro a chegar à meta). Abrem-se no menu da TV e jogam todos os que têm o telemóvel ligado. No Luz Verde, o porteiro às vezes finge que se vira: só conta a cor da luz.

**Classificação geral:** cada jogo dá de 10 pontos ao primeiro a 1 ao último, seja individual ou por equipas (os empatados dividem os lugares). Só contam jogos com pelo menos 3 pessoas; o Eu Nunca, o Mais Provável, o Isto ou Aquilo e o Facto ou Treta não dão pontos, porque não têm classificação final. Ganhar um duelo, um desafio ou uma missão secreta dá 3 pontos, mas só contam os 5 primeiros em que cada pessoa entra, ganhos ou perdidos. As recusas não contam. A TV mostra a classificação de 20 em 20 minutos, sempre numa pausa, e no menu há o botão “Classificação”. Depois da meia-noite, o Vencedor da Noite é o último dos “Prémios da noite”. As regras estão em `src/engine/pontos.ts`.

**Minijogos em 3D:** penáltis, shot à beira da mesa, braço de ferro, torre de copos, setas e rolha de champanhe. Saem nos duelos sorteados e em “Desafia alguém” > “Minijogo”, onde quem desafia escolhe o jogo, o adversário (ou duas pessoas para se enfrentarem) e o preço da derrota. Quem é desafiado pode recusar, mas paga logo. As regras estão em `src/engine/mini.ts` e as cenas em `src/mini3d/`; sem 3D joga-se na mesma, com desenhos simples. O braço de ferro só aparece em 3D na TV. A roda dos castigos também é em 3D na TV.

**Torneio:** vários jogos diferentes seguidos. No início escolhe-se quantas vitórias são precisas (2 a 5) e se entram só os jogos rápidos (Puxar a Corda, Ponte de Vidro, Luz Verde, Bomba, Dança das Cadeiras, Salta o Laser, Chão Falso e Corrida de Cavalos) ou também o quiz e o Impostor. Quem ganha um jogo soma uma vitória; nos jogos de equipas, somam todos os que ganharam. Se houver empate no topo, joga-se um desempate (Luz Verde, Ponte de Vidro, Bomba, Dança das Cadeiras, Salta o Laser ou quiz) em que só contam os empatados, até sobrar um. São precisos pelo menos 3 telemóveis. Pode sair-se para o menu e retomar mais tarde; os jogos abertos pelo menu não contam. As regras estão em `src/engine/torneio.ts`.

**Jogos de eliminação:** na **Bomba**, quem a tem toca na cor pedida e passa-a a outra pessoa antes de rebentar. Na **Dança das Cadeiras**, toca-se para sentar quando a música para; quem toca antes perde o lugar. No **Salta o Laser**, salta-se quando ele chega aos pés; não há vidas e ele acelera até sobrar uma pessoa. No **Chão Falso**, decoram-se 16 ladrilhos e corre-se para o símbolo pedido. O último em jogo ganha. As regras estão em `src/engine/arena.ts`.

**Entradas, vencedores e pódio em 3D:** o boneco de cada pessoa entra em palco na primeira vez que o telemóvel dela se liga (só no ecrã do grupo e no menu). Quem ganha um duelo dança no pódio, com quem perdeu ao lado. O Vencedor da Noite e o fim do torneio têm pódio, coroa e o grupo todo a dançar.

**Música:** uma playlist de 20 músicas em loop, por ordem à sorte, nos menus e nas esperas (apostas, preparação, resultados). Nos jogos de cartas fica muito baixinha; nos outros cala-se e ouvem-se os efeitos: sino, galope e público na corrida (`src/lib/hipodromo.ts`), esforço na corda, vento e vidro a estalar na ponte, passos e suspense na luz (`src/lib/ambiente.ts`). A música e os efeitos têm volumes à parte, que também se escolhem no comando, em Grupo. Só a TV descarrega as músicas: guarda-as todas no início, tal como os jogos 3D, para não depender da internet a meio da noite. No topo da TV, a mesa de som tem a música, o botão para passar à seguinte e os efeitos. São de domínio público (CC0), do OpenGameArt; os créditos estão em `public/musica/CREDITOS.txt`. Para trocar músicas, põe o MP3 em `public/musica/` e muda a lista em `src/lib/faixas.ts`. Quando toca está em `src/lib/clima.ts`.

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

1. No PC da TV, abre o site e carrega em **Começar a festa**. Põe o browser em ecrã inteiro (F11; no Mac, Ctrl+Cmd+F).
2. Junta os nomes e escolhe um jogo. Não é preciso ler nenhum código para começar.
3. Quando quiserem usar telemóveis, carrega em **Ligar telemóveis** (tecla C). Aparecem dois códigos: um para cada pessoa jogar no seu telemóvel e outro para quem vai comandar a TV. O Jogo das Palavras e o Impostor mostram o código sozinhos.

No telemóvel, os seis emojis ao fundo do ecrã voam na TV com o nome de quem os mandou.

| Tecla no PC | O que faz |
|---|---|
| Espaço | Ação principal |
| Setas e Espaço | Passar pelos jogos no menu e jogar o que está em grande. Sem ninguém a mexer, o menu vai mostrando os jogos sozinho |
| 1 a 9, 0, Q, W, E, Y, I, A, J e T | Escolher jogo no menu (T é o torneio) |
| F | Acabar já o Quem Me Conhece, entre pessoas |
| P / S | Pausa / Saltar |
| D | Dar 30 segundos de defesa ao mais votado (Mais Provável) |
| M ou Esc | Voltar ao menu |
| C | Mostrar os códigos para ligar telemóveis (no grupo e no menu; já não há código escrito no topo) |
| P | No menu: prémios da noite, contados a partir dos votos, do quiz e das apostas. Depois da meia-noite, e de abertas as previsões, o botão fica amarelo |
| O | No menu: previsões para 2027 (escrever a partir das 23h20, abrir depois da meia-noite) |
| R | No menu: roda dos castigos para uma pessoa ao acaso |
| U | No menu: duelo entre duas pessoas ao acaso |
| X | Jogar sem telemóvel, passando o PC (Palavras e Impostor) |

**Jogo das Palavras:** cada pessoa lê o QR code, escreve o nome e as suas palavras. No ecrã ou no comando escolhes quantas palavras cada um escreve (1 a 10) e o tamanho dos grupos (2, 3 ou 4). O site sorteia os grupos e a ordem de quem explica. As três rondas usam as mesmas palavras: descrição, mímica e uma só palavra. Cada turno dura 1 minuto. Não há opção de passar: a palavra fica até o grupo acertar ou acabar o tempo, e nesse caso é a primeira do grupo seguinte. As outras voltam a baralhar-se.

**Quem Me Conhece:** cada pessoa responde no telemóvel a 8 perguntas sobre si (3 ou 4 gerais, 1 ou 2 sobre ex, traições e copos e 3 ou 4 sobre sexo, à sorte), escolhendo uma opção ou escrevendo outra. Até 15 pessoas, ninguém recebe uma pergunta que já saiu a outra. Pode trocar uma pergunta de que não goste. Depois a TV faz um quiz sobre cada pessoa: a resposta verdadeira e três erradas da mesma lista. Quem respondeu a menos de 3 não tem ronda. Cada resposta certa vale 100 pontos, mais até 50 pela rapidez (os primeiros 2 segundos valem o mesmo para todos); cada errada tira 50; não responder vale 0. Assim, responder ao calhas dá zero em média. Nas perguntas sobre si, cada um recebe a média que faz nas outras. Pode acabar-se depois de qualquer pessoa.

**Duelos surpresa:** de 5 em 5 a 9 em 9 minutos, entre cartas ou rondas, a TV interrompe e chama duas pessoas com telemóvel ligado para um minijogo de segundos. Assim que o duelo aparece, os outros têm 15 segundos para votar em quem vai ganhar; depois a TV mostra quantos votos tem cada um e de quem são. Quem falhar a aposta bebe 1 gole. Quem perder o duelo vai à roda dos castigos (num empate, os dois cumprem um penálti), e o jogo continua onde estava. Desligam-se em Duelos surpresa, no ecrã do grupo.

**Desafia alguém:** botão no telemóvel. Há, no máximo, um desafio a cada 5 minutos para o grupo e um a cada 10 minutos por pessoa; quem comanda pode chamar o seguinte mais cedo. Ninguém se pode desafiar a si próprio. Escreve-se o desafio, escolhe-se uma ou duas pessoas e o preço da derrota. Aparece na TV quando chegar a vez dele, numa pausa do jogo; quem lançou menos desafios passa à frente e o telemóvel diz quanto falta. No fim, o grupo vota em quem ganhou. Quem for desafiado pode recusar, mas paga. Se só houver uma pessoa desafiada e ela conseguir, paga quem desafiou. No modo **Quais são as hipóteses?**, a pessoa desafiada escolhe o limite (de 2 a 100), os dois escolhem um número em segredo e a TV mostra-os ao mesmo tempo: se forem iguais, tem de o fazer. Desliga-se em Desafios e missões.

**Missão secreta:** botão no telemóvel. Escolhe-se uma pessoa e escreve-se o que ela tem de fazer sem ninguém reparar. Só ela a vê e tem 20 minutos. Quando carregar em Já fiz, a TV pergunta na próxima pausa quem reparou. Se ninguém reparou, paga quem mandou. Quem disser que reparou tem de explicar o quê, e quem mandou a missão decide se acertou. Se for descoberta, recusar ou deixar passar o tempo, paga a pessoa que recebeu a missão. Há três tipos: **Normal** (20 minutos), **Relâmpago** (5 minutos, e quem mandou paga mais se correr bem) e **A dois** (duas pessoas cumprem-na juntas).

**Agente secreto:** de 25 em 25 minutos, a TV dá em segredo uma missão a alguém, começando por quem menos vezes o foi. A TV só diz que há um agente na sala. No fim, quem disser que reparou escolhe a missão certa entre quatro.

**Acusar:** em “Missão secreta” > “Acusar”, qualquer pessoa pode apontar o dedo a outra a qualquer momento, uma vez a cada 5 minutos. A TV trata disso na próxima pausa. Se acertar, a missão cai; se falhar, paga quem acusou e a missão continua.

**Roda dos castigos:** quem perde um duelo gira-a no seu telemóvel. No Mais Provável, cerca de uma em cada três vezes, o mais votado também lá vai, em vez de beber 2 goles. No menu, o botão Roda (tecla R) escolhe uma pessoa ao acaso. Desliga-se no ecrã do grupo.

**Previsões para 2027:** a partir das 23h20, quando um jogo acaba, a TV avisa que é hora de escrever previsões. Cada pessoa escreve até 2, sobre alguém do grupo. Ficam fechadas até à meia-noite. Depois abrem-se uma a uma e o grupo vota em quem as escreveu.

**Jogar e comandar no mesmo telemóvel:** no PC, em Ligar telemóveis, escolhe-se uma palavra-passe. No telemóvel, entra-se para jogar, toca-se no emoji do topo e escreve-se a palavra-passe. O código Para comandar também a pede. Sem palavra-passe definida, nenhum telemóvel comanda. O telemóvel que a escreveu fica lembrado até a palavra-passe mudar ou outro a escrever. Só o PC a guarda e cada pessoa tem 5 tentativas.

**Caixa de frases:** o Eu Nunca, o Mais Provável e a Surpresa começam com 1 minuto para toda a gente escrever frases no telemóvel (até 3 à espera por jogo). Saem a meio das outras, uma só vez e sem dizer quem as escreveu. Quem comanda pode começar logo ou saltar uma frase. Sem telemóveis ligados, o jogo começa logo na primeira carta.

**Quem cria e quem apaga:** as salas só se criam no PC; um telemóvel só entra com o código. Enquanto um telemóvel comanda, só ele tira pessoas ou começa do zero (separador Grupo). No PC, com palavra-passe guardada, começar do zero também a pede.

**Ecrã inteiro no telemóvel:** no Android, o primeiro toque esconde o endereço e a barra de cima; quem sair volta a entrar no botão do topo. Também dá para instalar como app. No iPhone, a Apple só o permite pelo ícone: no Safari, Partilhar, Adicionar ao ecrã principal, e abrir por lá.

**Depois de publicar uma versão nova:** atualiza a página da TV com Ctrl+F5 (no Mac, Cmd+Shift+R) e confirma no aviso do browser. Se te esqueceres, os telemóveis avisam. Quem mudar o que a TV envia aos telemóveis tem de subir `VERSAO` em `src/net/protocol.ts`.

**Boneco e emoji de cada um:** toca-se no emoji, no topo do telemóvel, para mudar o boneco (penteado, cor do cabelo, pele, barba, óculos e o que leva na cabeça) ou o emoji. Não há dois emojis iguais. Nos jogos em 3D, cada pessoa aparece com o seu boneco e com o emoji estampado na camisola. A cor da camisola é a do jogo.

**Isto ou Aquilo e Mais Provável:** cada um vota no seu telemóvel. Os votos só aparecem quando todos os telemóveis ligados votarem, ou quando alguém carregar em Mostrar.

**Quem Sabe, Sabe:** dez perguntas, das fáceis (100 pontos) às difíceis (300). Uma resposta certa vale entre metade e o valor inteiro, conforme a rapidez. Uma errada tira metade do valor. Não responder não tira nada.

**Já venho:** quem vai sair por um bocado toca no emoji, no topo do telemóvel, e carrega em **Já venho**. Deixa de ser chamado para duelos, desafios, missões e roda, e ninguém espera pelo voto dele. Os pontos ficam. Volta com **Já voltei**, ou quem comanda carrega em **Já voltou** no ecrã do grupo.

**Cópia do grupo e dos pontos:** no ecrã do grupo, na TV, **Guardar cópia do grupo e dos pontos** descarrega um ficheiro. Noutro computador, **Abrir uma cópia**, na página inicial, continua a noite com o mesmo código; cada pessoa volta a escolher o seu nome e a palavra-passe do comando define-se outra vez. O ficheiro inclui missões e previsões por abrir, por isso não o partilhes. O jogo que estiver a meio não fica guardado.

Deixa o separador da TV aberto. Se alguém o tentar fechar ou atualizar com o grupo criado, o browser pergunta primeiro (o texto do aviso é o do próprio browser). Se fechar na mesma, volta a abrir o site e carrega em **Continuar a noite**.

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
| `missoes.json` | Ideias para as missões secretas e para o agente secreto |
| `missoesDois.json` | Ideias para as missões a dois |
| `hipoteses.json` | Ideias para o “Quais são as hipóteses de…?” |
| `desafios.json` | Desafios do modo sem álcool |
