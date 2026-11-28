# Pacote Oficial de Áudio & Vozes (ElevenLabs) — *Noite na Mata: Bodycam PS2*

Este guia contém **todos os nomes de arquivos, estrutura de pastas, prompts de Sound Effects (em inglês para máxima fidelidade no modelo da ElevenLabs) e roteiros completos de dublagem em PT-BR** para você gerar no **ElevenLabs** e subir em um repositório público no GitHub.

> **Nota importante:** Você **não precisa gerar 100% dos arquivos de uma vez** se não quiser gastar muitos créditos! Nosso motor de áudio (`GameAudio`) será atualizado para carregar automaticamente qualquer arquivo `.mp3` (ou `.ogg`/`.wav`) presente no seu repositório e manter o sintetizador procedural atual como *fallback* automático caso algum arquivo opcional falte. Além disso, aplicaremos via Web Audio API filtro real de **rádio walkie-talkie militar + espacialização 3D** nas falas dentro do jogo!

---

## 1. Estrutura de Pastas para o seu Repositório no GitHub

Crie um repositório público no GitHub com esta estrutura de pastas (formato `.mp3` padrão exportado pela ElevenLabs):

```text
seu-repositorio-audio/
├── ambient/
│   ├── loop_wind_forest.mp3
│   ├── loop_heavy_rain.mp3
│   ├── loop_horror_drone.mp3
│   ├── loop_fireplace.mp3
│   ├── loop_generator.mp3
│   └── loop_tornado_roar.mp3
├── sfx/
│   ├── pistol_shot.mp3
│   ├── smg_shot.mp3
│   ├── shotgun_shot.mp3
│   ├── rifle_shot.mp3
│   ├── weapon_reload.mp3
│   ├── weapon_dry_click.mp3
│   ├── low_ammo_ping.mp3
│   ├── melee_swing.mp3
│   ├── shove_impact.mp3
│   ├── hit_flesh.mp3
│   ├── headshot_splatter.mp3
│   ├── bone_break.mp3
│   ├── molotov_shatter_fire.mp3
│   ├── frag_explosion.mp3
│   ├── footstep_wood.mp3
│   ├── footstep_grass.mp3
│   ├── footstep_stone.mp3
│   ├── door_creak.mp3
│   ├── window_slide.mp3
│   ├── glass_break.mp3
│   ├── hammer_nail.mp3
│   ├── crowbar_pry.mp3
│   ├── wood_break.mp3
│   ├── barbed_wire.mp3
│   ├── bear_trap_arm.mp3
│   ├── bear_trap_snap.mp3
│   ├── well_water_draw.mp3
│   ├── thunder_crack.mp3
│   ├── tornado_siren.mp3
│   ├── tornado_debris_hit.mp3
│   ├── radio_static_tune.mp3
│   ├── nightvision_on.mp3
│   ├── wave_horn.mp3
│   ├── dawn_chime.mp3
│   ├── heartbeat_loop.mp3
│   ├── breath_exhausted.mp3
│   ├── zombie_groan_walker.mp3
│   ├── zombie_groan_runner.mp3
│   ├── zombie_groan_brute.mp3
│   ├── zombie_screamer.mp3
│   ├── zombie_acid_spit.mp3
│   ├── zombie_attack_bite.mp3
│   └── zombie_brute_step.mp3
└── voices/
    ├── radio/
    │   ├── radio_nightfall.mp3
    │   ├── radio_storm.mp3
    │   ├── radio_heavy_rain.mp3
    │   ├── radio_blackout.mp3
    │   ├── radio_blood_moon.mp3
    │   ├── radio_tornado_forming.mp3
    │   ├── radio_tornado_touchdown.mp3
    │   ├── radio_airdrop_inbound.mp3
    │   ├── radio_no_signal_cooldown.mp3
    │   └── radio_story_finale_491782.mp3
    ├── elias/
    │   ├── elias_daily_gift.mp3
    │   ├── elias_trade_done.mp3
    │   ├── elias_trade_need_items.mp3
    │   ├── elias_torn_book_spawn.mp3
    │   ├── elias_final_page_confession.mp3
    │   ├── elias_overwatch_shot.mp3
    │   ├── elias_tornado_warning.mp3
    │   └── elias_blood_moon.mp3
    └── player/
        ├── player_low_ammo.mp3
        ├── player_reloading.mp3
        ├── player_bleeding.mp3
        ├── player_hurt_grunt.mp3
        ├── player_second_wind.mp3
        ├── player_supercell_sky.mp3
        ├── player_downed_help.mp3
        └── player_revived_thanks.mp3
```

---

## 2. Prompts para ElevenLabs Sound Effects (`Sound Effects`)

> **Dica na ElevenLabs:** Na aba **Sound Effects**, cole o texto em inglês abaixo, ajuste o **Duration** recomendado e ative a chave **Loop** apenas nos sons marcados com `Loop: ON`.

### A. Ambiência Contínua (`ambient/` — Marcar `Loop: ON`)

| Arquivo | O que é | Duração | Prompt para colar no ElevenLabs Sound Effects |
| :--- | :--- | :---: | :--- |
| `loop_wind_forest.mp3` | Vento frio na mata à noite | `10s` (`Loop: ON`) | `Seamless eerie night wind blowing through dense pine forest trees, subtle haunting draft, dark survival horror ambience, no music` |
| `loop_heavy_rain.mp3` | Chuva torrencial pesada | `10s` (`Loop: ON`) | `Seamless heavy rainstorm downpour hitting pine leaves, mud ground and wooden cabin roof, realistic storm foley, no thunder, no music` |
| `loop_horror_drone.mp3` | Sub-drone tenso estilo PS2 | `12s` (`Loop: ON`) | `Seamless dark analog PS2 survival horror low sub-bass atmospheric drone, subtle tape hiss, oppressive dread, no melody, no percussion` |
| `loop_fireplace.mp3` | Lareira de lenha crepitando | `10s` (`Loop: ON`) | `Seamless cozy yet gritty indoor wood fireplace crackling, burning logs and warm embers popping, close perspective foley` |
| `loop_generator.mp3` | Gerador a diesel ligado | `8s` (`Loop: ON`) | `Seamless old portable diesel power generator running idle outdoors, steady mechanical chugging engine hum and exhaust rattle` |
| `loop_tornado_roar.mp3` | Rugido contínuo do Tornado F4 | `10s` (`Loop: ON`) | `Seamless colossal F4 tornado vortex roar, deep freight-train sub-bass rumble mixed with violent howling cyclone wind and swirling debris` |

---

### B. Armas, Combate & Gore (`sfx/` — `Loop: OFF`)

| Arquivo | O que é | Duração | Prompt para colar no ElevenLabs Sound Effects |
| :--- | :--- | :---: | :--- |
| `pistol_shot.mp3` | Tiro de Pistola 9mm | `1.2s` | `Single punchy 9mm tactical pistol gunshot outdoors at night, crisp metallic slide snap and short forest echo, bodycam microphone clipping feel` |
| `smg_shot.mp3` | Tiro único de SMG 9mm | `0.8s` | `Single compact 9mm submachine gun shot, sharp fast mechanical bolt snap, gritty tactical bodycam audio` |
| `shotgun_shot.mp3` | Tiro de Calibre 12 + Pump | `1.6s` | `Heavy 12-gauge pump-action shotgun blast followed immediately by a gritty metallic pump rack ejecting a shell, loud bodycam gun audio` |
| `rifle_shot.mp3` | Tiro de Rifle .308 + Ferrolho | `2.0s` | `Powerful .308 bolt-action hunting rifle gunshot with deep forest crack, followed by manual metallic bolt cycle` |
| `weapon_reload.mp3` | Recarga tática de arma | `1.5s` | `Tactical firearm magazine eject click, metallic ammo clip insertion slap and slide rack foley, close perspective` |
| `weapon_dry_click.mp3` | Clique de arma sem munição | `0.5s` | `Empty firearm dry fire metallic trigger click, sharp close foley` |
| `low_ammo_ping.mp3` | Aviso metálico de pouca bala | `0.6s` | `Subtle crisp metallic rifle magazine follower spring ping indicating low ammunition, clean mechanical foley` |
| `melee_swing.mp3` | Golpe de arma branca no ar | `0.7s` | `Fast heavy melee weapon whoosh cutting through air, axe or crowbar swing foley` |
| `shove_impact.mp3` | Empurrão físico `[V]` | `0.8s` | `Heavy tactical two-handed shove impact against cloth and chest, quick fabric rush and dull body thud` |
| `hit_flesh.mp3` | Impacto em carne podre | `0.8s` | `Visceral wet flesh impact and blade slash hitting rotten zombie tissue, horror foley` |
| `headshot_splatter.mp3` | Explosão de crânio (Headshot) | `1.4s` | `Brutal heavy caliber skull shatter and wet gore splatter impact, bone crunch and liquid burst, survival horror foley` |
| `bone_break.mp3` | Osso quebrando / amputação | `0.9s` | `Sharp wet bone snap and tendon tear sound effect, close horror foley` |
| `molotov_shatter_fire.mp3` | Molotov quebrando e incendiando | `3.0s` | `Glass bottle shattering on ground with immediate whoosh of gasoline igniting into roaring flames` |
| `frag_explosion.mp3` | Explosão de Granada | `2.8s` | `Loud military fragmentation grenade explosion outdoors, heavy sub-bass shockwave, dirt and shrapnel scatter, bodycam mic distortion` |

---

### C. Passos, Cabana, Armadilhas & Clima (`sfx/` — `Loop: OFF`)

| Arquivo | O que é | Duração | Prompt para colar no ElevenLabs Sound Effects |
| :--- | :--- | :---: | :--- |
| `footstep_wood.mp3` | Passo em tábua da cabana | `0.5s` | `Single heavy boot footstep on old hollow wooden cabin floorboard with subtle wood creak` |
| `footstep_grass.mp3` | Passo na mata/folhas | `0.5s` | `Single boot footstep crunching on damp forest grass, dead pine needles and dirt` |
| `footstep_stone.mp3` | Passo no concreto do porão | `0.5s` | `Single heavy boot footstep on cold damp underground cellar stone floor` |
| `door_creak.mp3` | Abrir/fechar porta da cabana | `1.2s` | `Old heavy wooden cabin door rusty hinge creak and latch clunk` |
| `window_slide.mp3` | Abrir/fechar janela de madeira | `1.0s` | `Old wooden sash window sliding open in frame with wood friction and latch click` |
| `glass_break.mp3` | Vidraça estilhaçando | `1.4s` | `Cabin window glass pane smashing and shards falling onto wooden floor` |
| `hammer_nail.mp3` | Martelando tábua de barricada | `0.9s` | `Two sharp carpenter hammer strikes driving iron nails into thick wooden plank` |
| `crowbar_pry.mp3` | Arrancando tábua com pé-de-cabra | `1.3s` | `Iron crowbar prying nailed wooden plank off frame, screeching nails and straining wood` |
| `wood_break.mp3` | Barricada sendo despedaçada | `1.5s` | `Thick wooden barricade planks snapping and splintering apart violently` |
| `barbed_wire.mp3` | Instalando/rasgando arame farpado | `1.2s` | `Tense metallic barbed wire stretching, coiling and scraping against wood` |
| `bear_trap_arm.mp3` | Armando armadilha de urso | `1.1s` | `Heavy rusty steel bear trap spring being pulled back and locking with a sharp metallic click` |
| `bear_trap_snap.mp3` | Armadilha de urso disparando | `1.0s` | `Violent steel bear trap jaws slamming shut with bone crunch and metallic ring` |
| `well_water_draw.mp3` | Puxando balde d'água do poço | `2.5s` | `Rusty wooden well pulley rope creaking followed by wooden bucket splashing into cold underground water` |
| `thunder_crack.mp3` | Trovão forte na mata | `4.0s` | `Massive close lightning strike crack followed by deep rolling thunder echoing across dark forest valley` |
| `tornado_siren.mp3` | Alerta sinistro de Tornado F4 | `4.5s` | `Eerie haunting vintage civil defense storm siren wailing in the distance mixed with deep ominous thunderous wind drop` |
| `tornado_debris_hit.mp3` | Estilhaços/galhos do tornado | `1.2s` | `Violent storm wind gust pelting flying wood splinters, tree branches and dirt against bodycam` |
| `radio_static_tune.mp3` | Chiado de rádio militar 142.8 | `1.4s` | `Short military VHF transceiver squelch click, analog radio static burst and frequency tuning beep` |
| `nightvision_on.mp3` | Ligando Visão Noturna IR `[N]` | `1.0s` | `Tactical night vision goggles switch click followed by iconic high-pitched electronic capacitor whine charging up` |
| `wave_horn.mp3` | Alerta sombrio de Onda Noturna | `3.5s` | `Distant eerie low brass horror foghorn echoing through dark misty woods signaling an incoming zombie horde` |
| `dawn_chime.mp3` | Som de alívio ao Amanhecer | `4.0s` | `Warm atmospheric survival horror relief chord, soft morning wind chime and distant forest birds at sunrise` |
| `heartbeat_loop.mp3` | Batimento cardíaco em vida baixa | `1.2s` | `Deep visceral human heartbeat thump-thump inside chest, tense low-health horror sound effect` |
| `breath_exhausted.mp3` | Respiração ofegante sem fôlego | `2.0s` | `Male survivor gasping and panting heavily out of breath after sprinting in panic, close bodycam mic` |

---

### D. Zumbis — 7 Classes (`sfx/` — `Loop: OFF`)

| Arquivo | O que é | Duração | Prompt para colar no ElevenLabs Sound Effects |
| :--- | :--- | :---: | :--- |
| `zombie_groan_walker.mp3` | Gemido de Andarilho | `2.2s` | `Creepy guttural undead zombie moan and wet raspy breathing in dark woods, horror creature vocal` |
| `zombie_groan_runner.mp3` | Grunhido feroz de Corredor | `1.8s` | `Feral rabid infected runner snarling, aggressive choking hiss and fast raspy snarl` |
| `zombie_groan_brute.mp3` | Urro grave do Brutamontes | `2.5s` | `Deep monstrous hulking zombie brute low guttural growl and chesty roar` |
| `zombie_screamer.mp3` | Grito agudo do Gritador | `3.0s` | `Blood-curdling high-pitched mutated zombie screamer shriek echoing through forest night, terrifying horror vocal` |
| `zombie_acid_spit.mp3` | Cuspe ácido do Cuspidor | `1.2s` | `Disgusting wet garglingretch followed by a sharp pressurized acid spit hiss` |
| `zombie_attack_bite.mp3` | Ataque/mordida de zumbi | `1.2s` | `Ferocious zombie lunge snarl with snapping jaw bite and wet claw swipe` |
| `zombie_brute_step.mp3` | Pisada pesada do Brutamontes | `0.8s` | `Heavy giant monster stomp shaking muddy forest ground, deep low thud` |

---

## 3. Dublagens em Português (`Text to Speech` — Modelo `Eleven Multilingual v2` ou `Eleven v3`)

Crie **3 vozes** no **Voice Design** da ElevenLabs usando os prompts abaixo e gere os áudios em Português (`pt-BR`).

---

### VOZ 1: Operador de Rádio Militar / Central EVAC-ALPHA (`voices/radio/`)
- **Prompt para criar a voz no Voice Design:**
  > `40-year-old Brazilian military radio operator, calm but urgent tactical baritone voice, slightly gritty command center tone, clear diction, serious survival thriller delivery.`
- **Configuração sugerida:** `Stability: 55%`, `Similarity: 80%`, `Style Exaggeration: 25%`. *(Pode exportar a voz limpa mesmo: o jogo aplicará automaticamente chiado e filtro walkie-talkie 142.8 MHz via código!)*

| Arquivo (`voices/radio/`) | Quando toca no jogo | Texto exato para gerar no ElevenLabs (PT-BR) |
| :--- | :--- | :--- |
| `radio_nightfall.mp3` | Sintonizar o rádio durante o dia | `"Aqui é a escuta militar em cento e quarenta e dois ponto oito megahertz. A escuridão está caindo sobre Serra Negra. Trancafie as portas, pregue tábuas nas janelas e abasteça o gerador antes do pôr do sol. Câmbio."` |
| `radio_storm.mp3` | Previsão/evento de Tempestade Elétrica | `"Alerta meteorológico na frequência cento e quarenta e dois ponto oito. Frente severa de tempestade elétrica cruzando o vale. Use o barulho dos trovões para se mover sem ser ouvido pelos infectados. Câmbio."` |
| `radio_heavy_rain.mp3` | Previsão/evento de Chuva Torrencial | `"Boletim da escuta militar: chuva torrencial densa sobre a mata fechada. Visibilidade baixa no perímetro externo, mantenha a lanterna com bateria carregada. Câmbio."` |
| `radio_blackout.mp3` | Evento de Apagão na Cabana | `"Atenção posto da clareira: detectamos colapso total na subestação elétrica do setor. Acione o gerador a diesel externo imediatamente para manter os holofotes acesos. Câmbio."` |
| `radio_blood_moon.mp3` | Evento de Lua de Sangue | `"Alerta vermelho! Anomalia atmosférica confirmada: Lua de Sangue visível sobre Serra Negra. Os infectados estão em frenesi extremo! Não saia da cabana sem munição pesada e fogo. Câmbio!"` |
| `radio_tornado_forming.mp3` | Rádio detecta Supercélula no céu | `"Atenção sobreviventes no vale! Radar meteorológico detectou uma supercélula violenta girando exatamente acima da mata de vocês! Olhem para o céu e preparem abrigo subterrâneo antes da madrugada! Câmbio!"` |
| `radio_tornado_touchdown.mp3` | Tornado F4 tocou o solo (`<= 2 min`) | `"Emergência máxima! Tornado categoria F-quatro tocou o solo e está varrendo a floresta! Desçam para o porão agora ou fiquem longe de qualquer janela sem barricada! Repito: procurem abrigo imediato!"` |
| `radio_airdrop_inbound.mp3` | Pedir Suprimento Aéreo à noite | `"Coordenadas da cabana confirmadas, sobrevivente. Aeronave cargueira cruzando o vale agora... caixa militar lançada de paraquedas! Procure a fumaça do sinalizador vermelho na clareira. Boa sorte aí embaixo, câmbio!"` |
| `radio_no_signal_cooldown.mp3` | Rádio em recarga de suprimento | `"Negativo na solicitação, posto da clareira. Aeronave de apoio ainda em reabastecimento fora do setor. Aguente firme até a próxima janela noturna. Câmbio."` |
| `radio_story_finale_491782.mp3` | **ZERAMENTO DA HISTÓRIA (6/6 páginas + Código 49-17-82!)** | `"Código de comando quatro-nove, um-sete, oito-dois autenticado! Meu Deus... estamos recebendo o upload completo da sua câmera peitoral sobre o Projeto Eclipse! Cancelando bombardeio térmico sobre Serra Negra imediatamente! Equipe de extração EVAC-ALPHA autorizada ao amanhecer. Aguentem firme, o mundo inteiro vai saber a verdade!"` |

---

### VOZ 2: Sargento Elias — Veterano Sobrevivente no Sótão (`voices/elias/`)
- **Prompt para criar a voz no Voice Design:**
  > `55-year-old grizzled Brazilian army sergeant veteran, raspy weathered deep voice, exhausted and traumatized survivor hiding in a dark cabin attic, tense hushed urgency.`
- **Configuração sugerida:** `Stability: 40%`, `Similarity: 80%`, `Style Exaggeration: 40%`.

| Arquivo (`voices/elias/`) | Quando toca no jogo | Texto exato para gerar no ElevenLabs (PT-BR) |
| :--- | :--- | :--- |
| `elias_daily_gift.mp3` | Receber suprimento diário gratuito `[E]` | `"Ainda bem que você continua vivo, recruta. Pegue essa munição nove milímetros, uma atadura e rolo de arame farpado. Quando a noite cair, eu dou cobertura de rifle aqui de cima pela janela do sótão."` |
| `elias_trade_done.mp3` | Trocar 2x Sucata/Tábua com Elias | `"Fechado! Essa madeira e sucata vão reforçar meu posto. Leve seis cartuchos calibre doze e um coquetel molotov... faça cada disparo valer a pena lá fora."` |
| `elias_trade_need_items.mp3` | Interagir sem material de troca | `"Estou ficando sem reparos aqui em cima. Me traga duas sucatas ou duas tábuas de madeira, e eu te passo cartuchos de escopeta e um molotov dos meus fundos."` |
| `elias_torn_book_spawn.mp3` | Aos 2 min de partida (Caderno Rasgado surge!) | `"Ei! Escuta aqui de baixo! Achei meu caderno de campo rasgado da Operação Eclipse aqui no sótão! Suba a escada e leia antes que eu perca a coragem!"` |
| `elias_final_page_confession.mp3` | Entregando a 6ª e última página da história! | `"Você juntou quase tudo, não foi...? Eu não aguento mais carregar essa culpa sozinho. Toma... esta é a última página que eu arranquei, com os dígitos finais do código. Desça até o rádio militar e exponha o que eles fizeram neste vale!"` |
| `elias_overwatch_shot.mp3` | Quando Elias atira de rifle à noite cobrindo o pátio | `"Infectado na mira... menos um no pátio!"` |
| `elias_tornado_warning.mp3` | Quando o Tornado F4 toca o solo | `"Pelo amor de Deus, o vento vai arrancar o telhado! Feche as janelas ou desça pro porão agora, essa coisa tá engolindo a mata inteira!"` |
| `elias_blood_moon.mp3` | Quando começa Lua de Sangue | `"Olha a cor daquela lua... Eu já vi isso em treze de novembro. Eles vão vir correndo em bando, prepare as barricadas!"` |

---

### VOZ 3: Protagonista / Operador da Bodycam (`voices/player/`)
- **Prompt para criar a voz no Voice Design:**
  > `28-year-old tense Brazilian tactical operative, breathless close-mic chest bodycam perspective, raw realistic fear and adrenaline, whispered or urgent short survival callouts.`
- **Configuração sugerida:** `Stability: 35%`, `Similarity: 75%`, `Style Exaggeration: 45%`.

| Arquivo (`voices/player/`) | Quando toca no jogo | Texto exato para gerar no ElevenLabs (PT-BR) |
| :--- | :--- | :--- |
| `player_low_ammo.mp3` | Arma chega a `<= 2` balas | `"Droga... quase sem munição no pente."` |
| `player_reloading.mp3` | Recarregando em combate noturno | `"Recarregando, segura!"` |
| `player_bleeding.mp3` | Ao começar a sangrar (`isBleeding`) | `"Argh... corte fundo, tô sangrando! Preciso de uma atadura rápido."` |
| `player_hurt_grunt.mp3` | Receber golpe pesado | `"Urgh! Maldito!"` |
| `player_second_wind.mp3` | Empurrão de Segundo Fôlego (`HP < 28%`) | `"Sai de cima de mim, desgraçado!"` |
| `player_supercell_sky.mp3` | Ao avistar a Supercélula se formando no céu | `"Espera... que nuvem gigante é aquela girando lá no céu?"` |
| `player_downed_help.mp3` | Cair abatido no modo Co-op | `"Caí! Tô no chão sangrando, alguém me levanta aqui!"` |
| `player_revived_thanks.mp3` | Ser reanimado por aliado no Co-op | `"Ufa... valeu, irmão. Tô de pé de novo."` |

---

## 4. Como Enviar Quando Terminar

1. Suba os arquivos `.mp3` no seu **repositório público do GitHub** seguindo os nomes acima (mesmo que decida gerar primeiro as falas + os sons principais).
2. Me mande o **link do repositório público no GitHub** aqui no chat.
3. Eu vou baixar todos os arquivos direto para `public/assets/audio/` no projeto, integrar no `GameAudio` com **espacialização 3D, filtro de rádio militar 142.8 MHz nas transmissões, abafamento acústico dentro da cabana/porão e legendas sincronizadas**, mantendo testes automatizados 100% verdes!
