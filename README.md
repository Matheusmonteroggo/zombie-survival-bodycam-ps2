# Sobrevivência Zumbi — BODYCAM PS2

Jogo solo com uma primeira implementação cooperativa online, floresta e cabana procedurais. Os modelos, as texturas e o áudio do jogo são gerados por código; Three.js e Cannon ES são servidos pelo próprio servidor do jogo.

## Como executar

Requer Node.js 18 ou superior; depois de instalar as dependências, não é necessário acessar uma CDN.

```sh
npm start
```

Se `node_modules` ainda não existir, o `npm start` instala as dependências automaticamente antes de subir o servidor. Para instalar manualmente, use `npm install`.

Abra `http://localhost:3000`. Na prévia do Arena, compartilhe a URL pública da prévia com os outros jogadores; `localhost` de outra pessoa não aponta para seu computador. Fora da prévia, outros computadores precisam acessar o endereço público ou de rede do servidor. O áudio é ativado ao iniciar a partida.

## Cooperativo (etapa 5 inicial)

1. Todos acessam o mesmo servidor e escolhem **Multiplayer cooperativo**.
2. Uma pessoa digita nome e senha opcional e clica em **Criar sala**. Compartilhe o código de seis caracteres e a senha separadamente.
3. Os demais informam nome, código e senha e clicam em **Entrar por código**. Há espaço para até oito jogadores.
4. Todos clicam em **Marcar pronto**; o anfitrião inicia. Cada um clica em **Entrar no jogo** para capturar o mouse.
5. No jogo, Enter abre o chat; o botão **Voltar ao jogo** fecha-o. T inicia votação para anoitecer, aprovada quando todos os jogadores conectados e vivos votam.

A sala, a ocupação, as reivindicações dos itens iniciais e as votações são mantidas pelo servidor. Jogadores, zumbis, ciclo de tempo, portas, janelas e barricadas são sincronizados. Para evitar coleta parcial inconsistente, é necessário espaço para a pilha ou todo o conteúdo do caixote. Uma desconexão breve tenta recuperar a sessão por até 30 segundos; sair do host encerra a sala. O preset Médio é usado por todos na partida cooperativa para gerar o mesmo mundo.

### Limitações importantes do cooperativo

Esta é uma **implementação inicial, não toda a especificação multiplayer do GDD**. A IA, as ondas e a simulação de zumbis rodam no navegador do anfitrião; o servidor retransmite e valida parte das mensagens, mas **não é autoritativo para a física, inventários ou combate**. Não é um sistema seguro contra trapaça. Quando o host pausa, morre, perde a conexão ou deixa a página, a simulação pode parar; não há migração de host. A reconexão cobre interrupções do socket na mesma página, não restaura uma sessão depois de recarregar a página. Armadilhas, projéteis ácidos, efeitos de tiro e objetos descartados não são completamente sincronizados; descarte manual está desativado no cooperativo. Não há fogo amigo, ressurreição, dificuldade compartilhada, configuração de gore da sala, entrada tardia nem seleção de modo. Senhas são mantidas em memória no servidor; use HTTPS em rede pública. O solo continua independente das salas.

## Gore e controles

Com gore ativado, acertos criam feridas por região, gotas e poças; impactos próximos podem sujar a câmera. Uma machadada **letal** na cabeça ou membro pode separar somente a região atingida. Desligar o gore remove feridas e manchas e restaura os membros separados. Os cadáveres usam corpos rígidos e articulações Cannon ES, incluindo cotovelos e joelhos; membros separados recebem impulso e sangram por alguns segundos. A física considera uma aproximação local de pisos, aberturas, rampas, paredes, troncos e terreno. Para limitar o custo, só os oito cadáveres mais recentes mantêm física ativa; os demais conservam sua última pose. As articulações são simplificadas, não há colisão entre os próprios membros ou cadáveres, o terreno é amostrado em blocos e as colisões locais não acompanham alterações posteriores em portas e barricadas. A física dos cadáveres é visual e não é sincronizada entre jogadores.

WASD movimenta, mouse olha, Shift corre, Ctrl/C agacha, E interage, F liga a lanterna, R recarrega, 1–6 selecionam slots, B constrói, T vota/pula para a noite, I/Tab abre o inventário e Escape pausa. Volume, efeitos de lente, head-bob e gore são configuráveis.

## Testes

```sh
npm test
```

Os testes incluem quatro clientes Socket.IO reais para salas, senha, prontidão, chat/protocolo, voto, coleta e reconexão; um controlador cliente simulado para replicação de zumbis e dano; gore localizado, limites de efeitos, desligamento do gore, ragdoll e limpeza da física, modelos e ciclo noturno. O teste do compositor não renderiza WebGL; módulos de teste do Node podem exibir um aviso experimental. Não substituem um teste visual completo em navegadores e conexões reais.

## Deploy no Fly.io

O projeto inclui `Dockerfile` e `fly.toml` prontos para o Fly.io, com a máquina primária em São Paulo (`gru`).

```sh
fly launch --no-deploy
fly deploy
```

A aplicação fica em `https://zombie-survival-bodycam-ps2.fly.dev`. O health check usa `GET /api/health`; a máquina é suspensa quando fica ociosa e acorda na primeira conexão.

## Deploy no Render

O repositório inclui `render.yaml`, um Blueprint pronto para o Render.

1. No painel do Render, clique em **New +** e escolha **Blueprint**.
2. Conecte o repositório `Matheusmonteroggo/zombie-survival-bodycam-ps2` e selecione a branch `main`.
3. Confirme o serviço `zombie-survival-bodycam-ps2` (plano Free, região Ohio) e clique em **Apply**.
4. O Render executa `npm ci` e inicia com `npm start`; a porta é injetada pela variável `PORT`.
5. O health check usa `GET /api/health`. A URL pública fica no formato `https://zombie-survival-bodycam-ps2.onrender.com` (o Render acrescenta um sufixo se o nome já estiver em uso).

Cada push na branch `main` dispara um novo deploy. No plano Free o serviço hiberna após alguns minutos sem acesso e leva alguns segundos para acordar; WebSockets são suportados, então o cooperativo funciona normalmente.

## Pendências em relação ao GDD

Esta versão ainda **não implementa todo o GDD**. Além das limitações cooperativas acima, faltam NPCs, progressão persistente entre partidas (XP, níveis, perks, conquistas e diários ficam apenas na sessão do navegador) e a seleção de skins. O modo solo ainda utiliza o servidor local para servir os arquivos; não funciona abrindo o HTML diretamente. Áudio e gore são procedurais e estilizados, não gravações ou simulação anatômica realista.
