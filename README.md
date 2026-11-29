# NOITE NA MATA — BODYCAM SURVIVAL HORROR (PS2 EDITION) `v1.6.2`

Jogo 3D de terror e sobrevivência em primeira pessoa para navegador (**WebGL / Three.js + Física Ragdoll Cannon-es + Co-op Online Socket.IO**), combinando **estética low-poly de PlayStation 2** (texturas pixeladas procedurais `nearest-neighbor`, neblina densa, scanlines CRT) com **imersão claustrofóbica de câmera corporal (Bodycam AXON)** (distorção fisheye barrel, aberração cromática, ruído VHS, glitch de impacto e Visão Noturna Infravermelha `[N]`).

---

## Sumário

1. [Destaques da Edição Completa `v1.6.2` (100% GDD + Co-op Total)](#1-destaques-da-edição-completa-v162-100-gdd--co-op-total)
2. [Como Instalar e Rodar Localmente](#2-como-instalar-e-rodar-localmente)
3. [Como Fazer Deploy (Produção / Nuvem)](#3-como-fazer-deploy-produção--nuvem)
4. [Controles do Jogo](#4-controles-do-jogo)
5. [Arquitetura do Projeto](#5-arquitetura-do-projeto)
6. [Como Personalizar (Itens, Inimigos, Ondas e Mapa)](#6-como-personalizar-itens-inimigos-ondas-e-mapa)
7. [Créditos e Licenças](#7-créditos-e-licenças)

---

## 1. Destaques da Edição Completa `v1.6.2` (100% GDD + Co-op Total)

- **Anti-Congelamento Mobile + Autossuficiência da Voz (`v1.6.2`):**
  - O loop principal agora isola **qualquer exceção de frame** e sempre reagenda o próximo quadro (`try/catch/finally`), com watchdog que detecta quadros parados e registra tudo em `window.__game.__loopErrors` — o fim do "tela congela após ~30s no Android".
  - Perda de contexto WebGL (`webglcontextlost/restored`) e `AudioContext` fechado pelo sistema agora são **recuperados em vez de derrubar o frame**.
  - Chat co-op no celular **não abre o teclado sozinho** e ganhou um botão ✕ flutuante sempre visível; o editor de HUD ganhou ✕ e painel rolável com ações fixas na tela curta.
  - Watchdog WebRTC: reenvio de ofertas perdidas, detecção de faixa muda (envio/recepção) via `getStats`, ICE restart e **candidatos ICE em lote** para salas cheias.
- **Correção do Chat de Voz no Co-op (`v1.6.1`) — voz assimétrica entre PC e Android:**
  - O lado que **respondia** a oferta WebRTC prendia o microfone em um transceiver órfão (`mid: null`) e respondia `recvonly`: ele ouvia, mas nunca transmitia. Agora a faixa local é anexada ao transceiver **negociado** e a resposta sai `sendrecv`; se o microfone for ligado depois da conexão, uma renegociação automática libera o envio.
  - Reconexão ICE simétrica com backoff, `rollback` no perfect negotiation e fallback de oferta quando o pacote de sinalização se perde.
  - Saída de áudio com fallback para o elemento HTML quando o `AudioContext` está suspenso (comum no Android após segundo plano) e re-roteamento periódico.
  - Servidor expõe `GET /api/ice` com STUN padrão e TURN opcional (credenciais estáticas ou HMAC temporárias), essencial para redes móveis atrás de CGNAT.
- **Voz 3D por Proximidade no Co-op (`v1.6.0`):**
  - Chat de voz WebRTC com atenuação por distância, abafamento através de paredes/porão e relay de sinalização + estado de fala pelo servidor.
  - Botão **🎙 ATIVAR VOZ 3D** no lobby; escuta posicional funciona mesmo com o microfone bloqueado.
- **Correções da Edição Mobile (`v1.6.0`):**
  - Fim do travamento ao abrir/fechar o inventário ou quando o sistema operacional perde o `touchend` (touch identifiers órfãos).
  - Viewmodel de 1ª pessoa (braço + item equipado) some corretamente ao voltar para o Menu Principal ou para o Lobby Co-op.
- **Física de Colisões Orientadas (OBB) & Hitboxes Completas (`v1.1.0`):**
  - Sistema híbrido **AABB + OBB rotacionado + Cilindros** para jogador, ragdolls Cannon-es, projéteis e malha de navegação `NavGrid` dos zumbis.
  - Colisores dinâmicos nas **janelas** (folha superior fixa sempre sólida; folha inferior bloqueia quando fechada ou barricada e libera passagem agachada quando aberta) e **folhas de porta orientadas (OBB)** sem caixas fantasmas diagonais.
  - Hitboxes e oclusores completos para fundações de pedra, telhado/empenas do sótão, corrimãos diagonais, muretas do porão, móveis, carro abandonado, barraca, fogueira, 42 troncos caídos, baús de saque e caixotes de suprimento aéreo.
- **Paisagem Sonora Contínua & 38+ Efeitos Sonoros Procedurais (`v1.1.0`):**
  - **5 camadas ambientais contínuas** com compressor dinâmico master: vento orgânico com rajadas LFO, farfalhar de copas / chuva torrencial, sub-drone atmosférico PS2 (noturno / Lua de Sangue), **lareira 3D crepitando** e **gerador diesel 3D** espacializados na cabana.
  - **Sons dinâmicos do mundo:** pássaros e corvos diurnos, grilos, corujas, galhos estalando na mata à noite, rangidos estruturais de madeira dentro da cabana, respiração ofegante e batimentos cardíacos em vida crítica.
  - **Mais de 38 SFX procedurais:** passos por superfície (`madeira`, `pedra`, `grama/terra`), pulo `[Espaço]` e pouso, tiros distintos (`9mm`, `SMG`, `Cal.12` com pump-action, `.308`), headshot visceral, lâmina/contusão pesada, armadilhas armando/disparando, estilhaçar de vidro, pé-de-cabra, arame farpado, sirene de onda e carrilhão do amanhecer.
- **Replicação Multiplayer 100% via Servidor (`v1.1.0`):**
  - O servidor (`server/rooms.js`) persiste e sincroniza **absolutamente tudo**: portas, trancas, janelas, barricadas + arame farpado, **interruptores de luz**, **gerador + combustível**, **rádio militar**, **estado/trocas do Sargento Elias**, **itens descartados no chão (`[G]`)**, **armadilhas plantadas/disparadas/recolhidas sem duplicação**, **suprimentos aéreos**, **armas 3D nas mãos dos aliados + animação de corrida/mira**, tracers/sons 3D de tiros, projéteis ácidos do Cuspidor e restauração completa em reconexão (`room:rejoin` / `game:sync`).

- **Ciclo Dia/Noite Tático:** 5 minutos de Dia para explorar, saquear e fortificar + 10 minutos de Noite de escuridão extrema com ondas progressivas (ou modo infinito pós-amanhecer).
- **Cabana de 3 Níveis + Floresta Procedural com Seed:** Térreo mobiliado, Sótão com vigia e Porão escuro, cercados por POIs florestais (Carro Abandonado, Barraco de Suprimentos, Acampamento Destruído, Torre de Vigia, Poço Antigo).
- **Fortificação & Arame Farpado:** Portas trancáveis, janelas interativas, até 5 tábuas por abertura (`[Segure E]` ou atalho `[B]`), reparo com martelo + pregos e reforço de **Arame Farpado (`barbed_wire`)** que reduz dano sofrido e fere/atordoa infectados atacantes.
- **Combate Visceral & Gore Anatômico Low-Poly:**
  - Armas brancas (**Faca Tática, Martelo, Pé-de-Cabra, Bastão com Pregos, Facão, Machado de Incêndio**) com **Ataque Leve (clique rápido)** e **Ataque Pesado Carregado (segurar clique >= 0.36s)** + Empurrão Tático `[V]`.
  - Armas de fogo (**Pistola 9mm, Submetralhadora 9mm automática, Espingarda Cal.12, Rifle de Caça .308**), Arremessáveis (**Coquetel Molotov** com fogo em área e **Granada de Fragmentação**) e Armadilhas (**Armadilha de Urso** e **Estacas**).
  - Dano localizado por membro (cabeça, tronco, braços, pernas), **amputação em combate com zumbis vivos caindo para rastejar** e física **Ragdoll `cannon-es`** articulada na morte.
- **7 Classes de Infectados + Escalada de Janelas:** Andarilho (`WALKER`), Corredor (`RUNNER`), Rastejante (`CRAWLER`), Brutamontes Chefe (`BRUTE`), Gritador (`SCREAMER`), Cuspidor Ácido (`SPITTER`) e Espreitador Camuflado (`STALKER`), com pathfinding A*, sentidos de visão/audição/luz e animação procedural de **escalada sobre peitoris de janela**.
- **Gerador Diesel, Rádio Militar & Eventos Dinâmicos:** Tempestade Elétrica com relâmpagos, Lua de Sangue, Apagão na Cabana e Queda de Suprimentos Aéreos com paraquedas e sinalizador.
- **NPC Sobrevivente Interativo (`Sargento Elias`):** Guarda florestal ferido no sótão da cabana que entrega suprimentos diários, troca `2x Sucata` ou `2x Tábua` por munição pesada + Molotov e dispara tiros de cobertura pela janela durante a noite.
- **Progressão Persistente (`[K]`):** Níveis/XP, 6 Perks evoluíveis, 4 **Uniformes / Skins Desbloqueáveis** (refletidos nas luvas/mangas em 1ª pessoa e no modelo 3D Co-op), 5 Diários de Lore espalhados pelo mapa e 8 Conquistas, além de 4 Dificuldades (`Explorador`, `Sobrevivente`, `Pesadelo`, `Hardcore` com permadeath).
- **Multiplayer Cooperativo Online (até 8 Jogadores):** Salas por código de 6 caracteres + senha opcional, configurações de lobby do Host (`Dificuldade`, `Fogo Amigo`, `Gore`), **sistema de Abatido e Reanimar Aliados (`[Segure E]`)**, **Placar Tático `[Tab]`** (abates, mortes, revives, status, ping em tempo real), chat de rádio `[Enter]`, sincronização de mundo/zumbis/portas/barricadas/arame farpado/gerador/eventos e **migração automática de Host** em caso de queda inesperada.

---

## 2. Como Instalar e Rodar Localmente

### Pré-requisitos
- **Node.js `>= 18.0.0`** e `npm`
- Navegador moderno com suporte a **WebGL** e **Web Audio API** (Chrome, Edge, Firefox, Brave ou Safari)

### Passo a passo
```bash
# 1. Entre na pasta do projeto
cd zombie-survival

# 2. Instale as dependências
npm install

# 3. Inicie o servidor HTTP + WebSocket (Socket.IO)
npm start
```

Abra no navegador:
```text
http://localhost:3000
```

### Executar a suíte automatizada de testes
```bash
npm test
```

---

## 3. Como Fazer Deploy (Produção / Nuvem)

O projeto é um servidor Node.js único (`server.js`) que serve tanto os arquivos estáticos de `public/` (e módulos `three` / `cannon-es`) quanto o servidor **Socket.IO** na mesma porta (`process.env.PORT || 3000`).

### Render / Railway / Fly.io / Heroku
1. Suba o repositório contendo `package.json`, `server.js`, `server/` e `public/`.
2. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Variáveis de Ambiente (opcionais):** `PORT=3000`, `HOST=0.0.0.0`
3. Ative **WebSockets** (habilitado por padrão no Render, Railway e Fly.io) para suporte ao modo Cooperativo.

### TURN opcional para voz em redes móveis (CGNAT)

O chat de voz funciona só com STUN quando os jogadores conseguem conexão direta. Em redes móveis com CGNAT (comum no 4G/5G), configure um servidor TURN no deploy — o cliente busca `GET /api/ice` automaticamente:

| Variável | Efeito |
| --- | --- |
| `TURN_URLS` | Lista separada por vírgula, ex. `turn:turn.seudominio.com:3478,turns:turn.seudominio.com:5349` |
| `TURN_USERNAME` + `TURN_CREDENTIAL` | Credenciais estáticas do TURN |
| `TURN_SECRET` | Alternativa recomendada: gera usuário/senha temporários HMAC-SHA1 (coturn com `use-auth-secret`) |
| `TURN_TTL` | Validade das credenciais temporárias em segundos (padrão `86400`) |

Sem `TURN_URLS` (ou sem credenciais válidas), o endpoint retorna apenas STUN e nada quebra. Exemplo de resposta:

```json
{
  "ok": true,
  "iceServers": [
    { "urls": ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { "urls": ["turn:turn.seudominio.com:3478"], "username": "1767225600:noite-na-mata", "credential": "..." }
  ],
  "turnConfigured": true
}
```

### Diagnóstico rápido no navegador/WebView

Com o jogo aberto, no console:

```js
window.__game.__loopErrors          // erros de frame recuperados (loop, webgl, promises)
window.__game.__ctxLost             // true se o contexto WebGL caiu e está sendo restaurado
window.__game.network.voice.diagnostics  // eventos de voz (ice-restart, offer-resent, in/out-stalled)
```

Se a tela congelar, esses registros mostram o que falhou — o loop em si continua rodando por design desde a `v1.6.2`.


### VPS Linux com PM2 + Nginx
```bash
npm ci --omit=dev
PORT=3000 HOST=0.0.0.0 pm2 start server.js --name bodycam-ps2
```
No Nginx, encaminhe `/` e `/socket.io/` com `proxy_http_version 1.1`, `Upgrade $http_upgrade` e `Connection "upgrade"`.

---

## 4. Controles do Jogo

| Tecla / Botão | Ação |
| --- | --- |
| `W` `A` `S` `D` | Movimentar |
| `Mouse` | Olhar / Mirar (câmera peitoral Bodycam) |
| `Shift Esquerdo` | Correr (consome Stamina e emite ruído) |
| `C` ou `Ctrl Esquerdo` | Agachar (modo furtivo silencioso) |
| `Espaço` | Pular |
| `Clique Esquerdo` (rápido) | Disparar arma / Arremessar / **Golpe Corpo-a-Corpo Leve** |
| `Clique Esquerdo` (segurar >= 0.36s) | **Golpe Corpo-a-Corpo Pesado Carregado** (+68% dano, +alcance, amputação) |
| `Clique Direito` / `Q` | Usar consumível ativo ou posicionar armadilha |
| `B` | **Atalho Rápido de Barricada:** pregar tábua, instalar Arame Farpado ou reparar |
| `V` | Empurrão Tático (afasta infectados próximos) |
| `R` | Recarregar arma / Reparar barricada / Trocar pilha da lanterna |
| `F` | Ligar / Desligar Lanterna |
| `N` | Ligar / Desligar **Visão Noturna Infravermelha (IR)** |
| `E` (toque rápido) | Coletar item, abrir porta/janela, falar/negociar com **Sargento Elias**, usar Gerador, Rádio, Lâmpadas, Cama ou Notas |
| `E` (segurar) | Pregar tábua, trancar/destrancar porta, vasculhar baú ou **Reanimar Aliado Abatido** |
| `X` (segurar) | Arrancar tábua de uma barricada |
| `1` – `6` / `Scroll` | Selecionar slot do Cinturão Rápido (Hotbar) |
| `G` | Largar item equipado no chão |
| `I` (ou `Tab` no Solo) | Abrir / Fechar Mochila de Inventário |
| `Tab` (segurar no Co-op) ou `F1` | Exibir **Placar Tático em Tempo Real** (Kills, Mortes, Revives, Status, Ping) |
| `K` | Abrir **Habilidades (Perks), Uniformes (Skins), Diários e Conquistas** |
| `T` | Avançar o Dia direto para o Anoitecer (votação no Co-op) |
| `Enter` | Abrir Chat de Rádio no modo Cooperativo |
| `Esc` / `P` | Menu de Pausa |

---

## 5. Arquitetura do Projeto

```text
zombie-survival/
├── server.js                 # Servidor Express + Socket.IO + endpoint /api/health
├── server/
│   └── rooms.js              # Salas Co-op (até 8p), settings do host, placar, revive, FF e migração de host
├── public/
│   ├── index.html            # HUD Bodycam OSD, Tela PS2 de Loading, Placar [Tab] e Modais
│   ├── style.css             # Estilização tática CRT/PS2 sem dependências externas
│   └── js/
│       ├── main.js           # Loop principal, orquestração de estados, NPC Vigia e eventos globais
│       ├── config.js         # Constantes de gameplay, presets gráficos PS2 e dicionário i18n (pt-BR / en)
│       ├── utils.js          # PRNG com seed, texturas procedurais PS2 nearest-neighbor e colisão AABB
│       ├── world.js          # Cabana 3D (Térreo/Sótão/Porão), portas, janelas, barricadas c/ arame e NPC Elias
│       ├── environment.js    # Floresta procedural, POIs, iluminação Dia/Noite e eventos climáticos
│       ├── player.js         # Câmera Bodycam, metabolismo, animações 1ª pessoa, golpe pesado e estado abatido
│       ├── items.js          # Catálogo de itens, malhas 3D procedurais, ícones 32x32 e skins nas luvas/mangas
│       ├── inventory.js      # Mochila por slots/peso, pilha, divisão e cinturão rápido (1–6)
│       ├── loot.js           # Spawns garantidos e procedurais por zona + queda aérea de suprimentos
│       ├── zombies.js        # 7 classes low-poly articuladas, IA A*, escalada de janela e amputação viva
│       ├── combat.js         # Balística raycast, golpes leves/pesados, gore, ragdoll cannon-es, fogo e granadas
│       ├── progression.js    # XP/Níveis, Perks, Uniformes/Skins, Diários de Lore, Conquistas e Dificuldades
│       ├── postfx.js         # Pipeline GLSL Bodycam (fisheye, aberração cromática, grão VHS, IR noturno)
│       ├── audio.js          # Sintetizador Web Audio API 100% procedural e posicional 3D
│       ├── network.js        # Cliente Socket.IO Co-op, interpolação de aliados 3D, revive, FF e placar
│       ├── mobile.js         # Controles touch, analógico virtual, presets de HUD e tela cheia
│       ├── voice.js          # Voz 3D por proximidade (WebRTC) com atenuação por distância/paredes
│       └── ui.js             # Gerenciador de HUD diegético, inventário, abas [K], loading e placar
└── tests/                    # Testes automatizados (Node test runner + JSDOM + Socket.IO)
```

---

## 5.1 Clientes Desktop e Android (APK)

### Desktop (Electron)

A pasta `desktop/` contém o cliente Electron que abre o deploy do Render em tela cheia, com splash, menu próprio e tela de erro offline. Para buildar: `cd desktop && npm install && npm run dist` (no Windows, gera instalador NSIS e versão portable).

O shell libera **microfone** apenas para o host do jogo (voz 3D do co-op); câmera e outros recursos continuam bloqueados. No Windows, o microfone também precisa estar liberado em **Configurações → Privacidade → Microfone → Permitir que aplicativos da área de trabalho acessem o microfone**.

### Android (APK)

A pasta `android/` contém um shell **WebView** nativo que carrega o mesmo deploy do Render. O APK **não empacota o jogo**: ele abre o site no celular em paisagem e tela cheia, então qualquer update publicada no Render chega sem precisar rebuildar o APK.

O APK declara `RECORD_AUDIO` e pede a permissão em runtime na primeira vez que você toca em **🎙 ATIVAR VOZ 3D**. Se negar, é possível tentar de novo ou liberar nas configurações do app; a escuta 3D continua funcionando sem o microfone.

Para gerar (requer JDK 17+ e Android SDK `build-tools;35.0.0`; não precisa de Gradle nem Android Studio):

```powershell
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

O APK assinado sai em `android/dist/NoiteNaMata-1.6.2.apk`. Instalação, requisitos e backup do keystore: [`android/README.md`](android/README.md).

---

## 6. Como Personalizar (Itens, Inimigos, Ondas e Mapa)

### Adicionar um Novo Item ou Arma (`public/js/items.js` & `public/js/loot.js`)
1. Adicione a definição em `ITEMS` dentro de `public/js/items.js` informando `id`, `namePt`, `nameEn`, `category`, `type` (`melee`, `ranged`, `throwable`, `trap`, `consumable`, `material`), `rarity`, `weight` e atributos de combate/efeito.
2. Em `createItemMesh3D(itemId, textures)` e `generateItemIcons()`, adicione o modelo low-poly 3D e o ícone 2D de `32x32`.
3. Inclua o `id` nas tabelas `ZONE_LOOT_POOLS` de `public/js/loot.js`.

### Ajustar ou Criar Classes de Zumbis (`public/js/zombies.js`)
1. Edite `ZOMBIE_CLASSES` no topo de `public/js/zombies.js` (`hp`, `speed`, `damage`, `attackRange`, `sightRange`, `hearingMult`, `scale`, `palette`).
2. Para alterar a composição e quantidade das ondas noturnas, ajuste `startNextWave()` em `public/js/zombies.js` ou os multiplicadores de dificuldade em `DIFFICULTIES` (`public/js/progression.js`).

### Alterar Duração do Dia/Noite, Mapa e POIs (`public/js/config.js` & `public/js/environment.js`)
- Em `public/js/config.js`, ajuste `DAY_DURATION` (padrão `300`s) e `NIGHT_DURATION` (padrão `600`s), limites de tábuas (`MAX_BARRICADE_PLANKS`) e taxas de metabolismo.
- Em `public/js/environment.js`, adicione novos pontos de interesse em `buildPointsOfInterest()` usando `this.collision.addBox(...)` para colisão automática e `this.loot.registerZone(...)` para gerar loot no local.

### Adicionar Novas Skins ou Perks (`public/js/progression.js`)
- Adicione entradas em `SKINS` (`sleeveHex`, `cuffHex`, `gloveHex`, `isUnlocked(data)`) ou `PERKS` em `public/js/progression.js`; a interface `[K]` e o modelo 3D em 1ª/3ª pessoa carregam automaticamente.

---

## 7. Créditos e Licenças

- **Código, Shaders GLSL, Modelos Low-Poly Procedurais, Texturas Pixeladas e Síntese de Áudio:** Desenvolvidos originalmente para o projeto *Noite na Mata — Bodycam PS2* (zero assets proprietários externos).
- **Bibliotecas Open-Source utilizadas:**
  - [Three.js](https://threejs.org/) — Licença MIT
  - [cannon-es](https://github.com/pmndrs/cannon-es) — Licença MIT
  - [Express](https://expressjs.com/) — Licença MIT
  - [Socket.IO](https://socket.io/) — Licença MIT
