import { CONFIG } from './config.js?v=1.6.1';

const PROFILE_KEY = 'bodycam_ps2_survivor_profile_v2';

export const DIFFICULTIES = {
  EXPLORER: {
    id: 'EXPLORER',
    namePt: 'Explorador',
    nameEn: 'Explorer',
    descPt: 'Menos infectados por onda (-28%), menor dano recebido e mais fôlego.',
    descEn: 'Fewer infected per wave (-28%), lower incoming damage and more stamina.',
    waveCountMult: 0.72,
    zombieHpMult: 0.85,
    zombieDmgMult: 0.72,
    zombieSpeedMult: 0.92,
    xpMult: 0.9,
    permadeathReset: false
  },
  SURVIVOR: {
    id: 'SURVIVOR',
    namePt: 'Sobrevivente',
    nameEn: 'Survivor',
    descPt: 'Experiência equilibrada padrão: início justo na Onda 1 com escalada tensa.',
    descEn: 'Balanced standard survival: fair Wave 1 start with tense night escalation.',
    waveCountMult: 1.0,
    zombieHpMult: 1.0,
    zombieDmgMult: 1.0,
    zombieSpeedMult: 1.0,
    xpMult: 1.0,
    permadeathReset: false
  },
  NIGHTMARE: {
    id: 'NIGHTMARE',
    namePt: 'Pesadelo',
    nameEn: 'Nightmare',
    descPt: 'Ondas maiores (+30%), infectados mais resistentes e agressivos (+25% XP).',
    descEn: 'Larger waves (+30%), tougher and faster infected (+25% XP).',
    waveCountMult: 1.3,
    zombieHpMult: 1.18,
    zombieDmgMult: 1.25,
    zombieSpeedMult: 1.07,
    xpMult: 1.25,
    permadeathReset: false
  },
  HARDCORE: {
    id: 'HARDCORE',
    namePt: 'Hardcore',
    nameEn: 'Hardcore',
    descPt: 'Dano letal, hordas implacáveis e perda de nível/perks ao morrer (+50% XP).',
    descEn: 'Lethal damage, relentless hordes and level/perk reset on death (+50% XP).',
    waveCountMult: 1.42,
    zombieHpMult: 1.25,
    zombieDmgMult: 1.45,
    zombieSpeedMult: 1.1,
    xpMult: 1.5,
    permadeathReset: true
  }
};

export const PERKS = {
  vitality: {
    id: 'vitality',
    maxLevel: 3,
    namePt: 'Vigor de Sobrevivente',
    nameEn: 'Survivor Vitality',
    descPt: '+15 Vida máxima e +12 Stamina máxima por nível.',
    descEn: '+15 Max Health and +12 Max Stamina per rank.'
  },
  iron_lungs: {
    id: 'iron_lungs',
    maxLevel: 3,
    namePt: 'Pulmão de Aço',
    nameEn: 'Iron Lungs',
    descPt: '-15% gasto de fôlego ao correr/golpear e +5% velocidade de movimento por nível.',
    descEn: '-15% sprint/melee stamina cost and +5% movement speed per rank.'
  },
  quick_hands: {
    id: 'quick_hands',
    maxLevel: 3,
    namePt: 'Mãos Rápidas',
    nameEn: 'Quick Hands',
    descPt: '+18% velocidade de recarga, vasculhar baús e pregar barricadas por nível.',
    descEn: '+18% reload, container search and barricade nailing speed per rank.'
  },
  gunslinger: {
    id: 'gunslinger',
    maxLevel: 3,
    namePt: 'Atirador Tático',
    nameEn: 'Tactical Marksman',
    descPt: '+12% dano com armas de fogo e -18% dispersão de mira por nível.',
    descEn: '+12% firearm damage and -18% aim spread per rank.'
  },
  brutal_strike: {
    id: 'brutal_strike',
    maxLevel: 3,
    namePt: 'Golpe Brutal',
    nameEn: 'Brutal Strike',
    descPt: '+18% dano corpo a corpo e +25% força no Empurrão [V] por nível.',
    descEn: '+18% melee damage and +25% [V] shove knockback per rank.'
  },
  pack_mule: {
    id: 'pack_mule',
    maxLevel: 3,
    namePt: 'Engenheiro de Campo',
    nameEn: 'Field Engineer',
    descPt: '+4.5 kg de carga na mochila, -18% gasto de bateria/IR e +18% reparo em barricadas.',
    descEn: '+4.5 kg carry capacity, -18% flashlight/IR drain and +18% barricade repair.'
  }
};

export const LORE_NOTES = [
  {
    id: 'note_cabin',
    titlePt: 'Diário do Guarda Florestal #01',
    titleEn: 'Ranger Log #01',
    locPt: 'Cabana Principal — Sala',
    locEn: 'Main Cabin — Living Room',
    bodyPt:
      '14 de Novembro — O rádio chiou a madrugada toda falando em quarentena militar na serra. Tranquei as janelas e deixei minha pistola 9mm sobre a mesa. Durante o dia a mata fica em silêncio absoluto... seja lá o que for essa infecção, eles fogem da luz solar direta.',
    bodyEn:
      'Nov 14 — Patrol radio crackled all night about a military quarantine on the ridge. I bolted the shutters and left my 9mm pistol on the table. By day the woods go dead silent... whatever this infection is, they shun direct sunlight.'
  },
  {
    id: 'note_basement',
    titlePt: 'Manual Sujo de Diesel #02',
    titleEn: 'Diesel-Stained Manual #02',
    locPt: 'Porão da Cabana',
    locEn: 'Cabin Basement',
    bodyPt:
      '17 de Novembro — O gerador externo na parede leste ainda segura a carga se abastecido com gasolina. Quando a rede cai em Apagão à noite, os holofotes externos revelam aqueles vultos camuflados na neblina e mantêm minhas baterias carregadas.',
    bodyEn:
      'Nov 17 — The east-wall diesel generator still holds load when fed gasoline. When the grid blacks out at night, the floodlights expose those cloaked stalkers in the fog and keep my batteries charged.'
  },
  {
    id: 'note_car',
    titlePt: 'Relatório AXON — Viatura 04',
    titleEn: 'AXON Report — Unit 04',
    locPt: 'Carro Abandonado (Sudeste)',
    locEn: 'Abandoned Car (Southeast)',
    bodyPt:
      '19 de Novembro — Eixo quebrado na trilha leste. Disparar no peito deles desperdiça munição; tiros de calibre pesado nas pernas destroem o equilíbrio na hora. Deixamos um galão reserva e explosivos junto ao porta-malas antes de recuar.',
    bodyEn:
      'Nov 19 — Snapped an axle on the east trail. Center-mass fire wastes ammo; heavy rounds to the legs shatter their stride immediately. Left a spare fuel can and explosives by the trunk before retreating.'
  },
  {
    id: 'note_camp',
    titlePt: 'Página Rasgada de Acampamento',
    titleEn: 'Torn Campsite Journal',
    locPt: 'Acampamento Destruído (Noroeste)',
    locEn: 'Torn Campsite (Northwest)',
    bodyPt:
      '22 de Novembro — Quando a lua ficou vermelha como sangue seco, ouvimos gritos agudos ecoando entre os pinheiros. Nunca se afaste demais da clareira à noite sem coquetéis Molotov: o fogo bloqueia corredores inteiros.',
    bodyEn:
      'Nov 22 — When the moon turned blood-red, piercing shrieks echoed through the pines. Never stray far from the clearing at night without Molotovs: fire locks down entire corridors.'
  },
  {
    id: 'note_shack',
    titlePt: 'Frequência Militar 142.8 MHz',
    titleEn: 'Military Frequency 142.8 MHz',
    locPt: 'Barraco de Suprimentos (Nordeste)',
    locEn: 'Supply Shack (Northeast)',
    bodyPt:
      '25 de Novembro — O avião cargueiro ainda responde ao transceptor da cabana durante a noite. Sintonize 142.8 MHz e eles lançam uma caixa militar de paraquedas com sinalizador vermelho na clareira.',
    bodyEn:
      'Nov 25 — The cargo plane still answers the cabin transceiver at night. Tune 142.8 MHz and they drop a parachute military crate with a red flare near the clearing.'
  }
];

export const STORY_META = {
  overrideCode: '49-17-82',
  eliasBookSpawnSec: 120,
  titlePt: 'DOSSIÊ OPERAÇÃO ECLIPSE // QUEBRA-CABEÇA DA VERDADE',
  titleEn: 'OPERATION ECLIPSE DOSSIER // PUZZLE OF TRUTH',
  epilogueTitlePt: 'TRANSMISSÃO 142.8 MHz CONFIRMADA — PROTOCOLO ECLIPSE QUEBRADO',
  epilogueTitleEn: '142.8 MHz TRANSMISSION CONFIRMED — ECLIPSE PROTOCOL BROKEN',
  epilogueBodyPt:
    'Com as 6 páginas rasgadas reunidas e o código de comando 49-17-82 transmitido pelo transceptor militar da cabana, a gravação criptografada da sua câmera peitoral AXON-BC03 perfurou o bloqueio de Serra Negra.\n\n' +
    'A verdade veio à tona: o surto não foi natural. O laboratório móvel "Eclipse" testava um micélio fotofóbico de guerra capaz de reanimar tecido morto na ausência de radiação UV solar. Quando a contenção ruiu em 13 de Novembro, o Alto Comando ordenou silêncio total e preparava a incineração aérea do vale com o Sargento Elias e qualquer sobrevivente ainda lá dentro.\n\n' +
    'Graças ao seu Dossiê transmitido ao vivo, o bombardeio térmico foi abortado e a unidade de resgate EVAC-ALPHA foi autorizada. Você desvendou todo o quebra-cabeça e zerou a história de Noite na Mata!',
  epilogueBodyEn:
    'With all 6 torn pages reassembled and command code 49-17-82 transmitted through the cabin military transceiver, your encrypted AXON-BC03 bodycam feed pierced the Serra Negra blackout.\n\n' +
    'The truth is exposed: the outbreak was man-made. Mobile lab "Eclipse" tested a photophobic war-mycelium that reanimates dead tissue in the absence of solar UV. When containment failed on Nov 13, High Command sealed the valley and scheduled an aerial thermal purge with Sgt. Elias and any survivors still inside.\n\n' +
    'Your live dossier aborted the purge and authorized EVAC-ALPHA extraction. You solved every piece of the puzzle and completed the story of Night in the Woods!'
};

// Historia descoberta aos poucos como um quebra-cabeca de paginas rasgadas (6 pecas que formam o Dossie + Codigo 49-17-82)
export const STORY_FRAGMENTS = [
  {
    id: 'frag_elias_book',
    pieceNumber: 1,
    cipherSlot: 0,
    cipherDigits: '49',
    titlePt: 'Caderno Rasgado de Elias (Pág. 1/6)',
    titleEn: 'Elias’s Torn Field Book (Page 1/6)',
    locPt: 'Sótão da Cabana — Ao lado do Sargento Elias',
    locEn: 'Cabin Attic — Beside Sgt. Elias',
    tornTopPt: '✂ ─── [CAPA MANCHADA DE SANGUE — METADE SUPERIOR ARRANCADA] ───',
    tornTopEn: '✂ ─── [BLOODSTAINED COVER — UPPER HALF RIPPED OUT] ───',
    bodyPt:
      '"...não era vacina florestal coisa nenhuma. Carregávamos cilindros do Projeto ECLIPSE quando o comboio tombou na serra. O fungo queima sob luz solar direta, mas à noite reativa os corpos em minutos. Arrancaram 5 folhas deste caderno durante a emboscada para esconder a senha de extração. Só restou o primeiro par cravado na contracapa: [ 49 - __ - __ ]..."',
    bodyEn:
      '"...it was never a forestry vaccine. We were hauling Project ECLIPSE canisters when the convoy wrecked on the ridge. The fungus burns under direct sunlight, yet at night it rewires corpses within minutes. Five pages were ripped from this journal during the ambush to hide the extraction cipher. Only the first pair remains etched on the cover: [ 49 - __ - __ ]..."',
    tornBottomPt: '✂ ─── [RESTO DA PÁGINA RASGADO EM DIAGONAL] ───',
    tornBottomEn: '✂ ─── [REMAINDER OF PAGE TORN DIAGONALLY] ───',
    cluePt:
      'PISTA #2: Uma folha rasgada caiu na bancada do PORÃO DA CABANA — ligue o Gerador Diesel ou desça ao porão após ler este caderno.',
    clueEn:
      'CLUE #2: A torn sheet fell onto the CABIN BASEMENT workbench — start the Diesel Generator or check the basement after reading this book.'
  },
  {
    id: 'frag_basement_ledger',
    pieceNumber: 2,
    cipherSlot: 1,
    cipherDigits: '17',
    titlePt: 'Meia-Página da Subestação (Pág. 2/6)',
    titleEn: 'Substation Half-Page (Page 2/6)',
    locPt: 'Porão da Cabana — Bancada Técnica',
    locEn: 'Cabin Basement — Workbench',
    tornTopPt: '✂ ─── [BORDA RASGADA COM MARCAS DE GRAXA E DIESEL] ───',
    tornTopEn: '✂ ─── [GREASE-STAINED JAGGED TEAR] ───',
    bodyPt:
      '"...cortaram a subestação da serra de propósito às 23h14 para que nenhuma câmera enviasse vídeo para fora do vale. Os voluntários expostos ao gás de camuflagem viraram vultos translúcidos na neblina (Espreitadores). Se religarmos a energia de emergência, o transceptor da sala alcança o satélite. Segundo par do protocolo anotado a carvão: [ __ - 17 - __ ]..."',
    bodyEn:
      '"...they cut the ridge substation at 23:14 on purpose so no camera could upload footage out of the valley. Test subjects exposed to camouflage aerosol became translucent stalkers in the mist. With emergency diesel power online, the living-room transceiver can reach orbital relay. Second protocol pair scribbled in charcoal: [ __ - 17 - __ ]..."',
    tornBottomPt: '✂ ─── [TEXTO ILEGÍVEL — RASGADO AO MEIO] ───',
    tornBottomEn: '✂ ─── [ILLEGIBLE — TORN IN HALF] ───',
    cluePt:
      'PISTA #3: A viatura que levava você (Operador BC-03) capotou a SUDESTE na mata. Procure a prancheta quebrada perto do carro abandonado.',
    clueEn:
      'CLUE #3: Patrol Unit 04 carrying your team crashed SOUTHEAST in the woods. Search near the wrecked car for the broken clipboard.'
  },
  {
    id: 'frag_car_clipboard',
    pieceNumber: 3,
    cipherSlot: null,
    cipherDigits: null,
    titlePt: 'Ordem Rasgada — Operador BC-03 (Pág. 3/6)',
    titleEn: 'Torn Directive — Operator BC-03 (Page 3/6)',
    locPt: 'Mata Sudeste — Viatura Abandonada',
    locEn: 'Southeast Woods — Wrecked Patrol Car',
    tornTopPt: '✂ ─── [CABEÇALHO CONFIDENCIAL AXON RASGADO] ───',
    tornTopEn: '✂ ─── [CONFIDENTIAL AXON HEADER TORN OFF] ───',
    bodyPt:
      '"...Operador AXON-BC03: sua câmera peitoral possui chave criptográfica de tribunal militar. Você não foi enviado para resgate — foi enviado como última testemunha. Se o vale não enviar o código de 6 dígitos na frequência 142.8 MHz antes da purga, os bombardeiros queimarão toda a Serra Negra ao amanhecer para apagar o Projeto Eclipse..."',
    bodyEn:
      '"...Operator AXON-BC03: your chest camera holds a court-martial cryptographic key. You were not sent for rescue—you were sent as the final witness. Unless the 6-digit override is broadcast on 142.8 MHz, bombers will incinerate Serra Negra valley to erase Project Eclipse..."',
    tornBottomPt: '✂ ─── [ASSINATURA ARRANCADA] ───',
    tornBottomEn: '✂ ─── [SIGNATURE TORN AWAY] ───',
    cluePt:
      'PISTA #4: A equipe científica fugiu para o ACAMPAMENTO A NOROESTE levando os dados sobre a Lua de Sangue.',
    clueEn:
      'CLUE #4: The science team fled toward the NORTHWEST CAMPSITE carrying the Blood Moon telemetry.'
  },
  {
    id: 'frag_camp_burned',
    pieceNumber: 4,
    cipherSlot: null,
    cipherDigits: null,
    titlePt: 'Laudo Chamuscado da Dra. Helena (Pág. 4/6)',
    titleEn: 'Dr. Helena’s Charred Page (Page 4/6)',
    locPt: 'Mata Noroeste — Fogueira do Acampamento',
    locEn: 'Northwest Woods — Ruined Campsite',
    tornTopPt: '✂ ─── [MARGEM CHAMUSCADA PELAS BRASAS] ───',
    tornTopEn: '✂ ─── [EDGES SCORCHED BY EMBERS] ───',
    bodyPt:
      '"...eu tentei queimar as amostras, mas os esporos subiram com a fumaça e tingiram a inversão térmica de vermelho — o que os soldados chamam de Lua de Sangue. Nessa fase o fungo funde múltiplos hospedeiros em Brutamontes e cria Gritadores que convocam a colmeia inteira. Entreguei o último par numérico ao piloto do cargueiro noturno e ao Barraco Nordeste..."',
    bodyEn:
      '"...I tried burning the samples, but spores rose with the smoke and dyed the thermal inversion crimson—what soldiers call the Blood Moon. In that phase the fungus fuses hosts into Brutes and spawns Screamers that summon the hive. I entrusted the final cipher pair to the night cargo pilot and the Northeast Shack..."',
    tornBottomPt: '✂ ─── [CANTOS CONSUMIDOS PELO FOGO] ───',
    tornBottomEn: '✂ ─── [CORNERS CONSUMED BY FIRE] ───',
    cluePt:
      'PISTA #5: Chame uma Queda de Suprimentos à noite no Rádio 142.8 MHz OU vasculhe o BARRACO DE SUPRIMENTOS A NORDESTE!',
    clueEn:
      'CLUE #5: Call in a Night Supply Drop on Radio 142.8 MHz OR search the NORTHEAST SUPPLY SHACK!'
  },
  {
    id: 'frag_airdrop_manifest',
    pieceNumber: 5,
    cipherSlot: 2,
    cipherDigits: '82',
    titlePt: 'Manifesto Aéreo VANT-07 (Pág. 5/6)',
    titleEn: 'VANT-07 Airdrop Manifest (Page 5/6)',
    locPt: 'Barraco Nordeste / Caixa Aérea 142.8 MHz',
    locEn: 'Northeast Shack / 142.8 MHz Supply Drop',
    tornTopPt: '✂ ─── [ETIQUETA DE PARAQUEDAS RASGADA] ───',
    tornTopEn: '✂ ─── [PARACHUTE MANIFEST TORN STRIP] ───',
    bodyPt:
      '"...Piloto VANT-07 para quem ainda estiver vivo na cabana: continuo lançando munição clandestina na frequência 142.8 MHz, mas meu transponder exige a confirmação humana do Sargento Elias e o terceiro par da chave para cancelar a incineração aérea: [ __ - __ - 82 ]. Falem com Elias no sótão — ele guarda a última página no bolso interno!"',
    bodyEn:
      '"...Pilot VANT-07 to anyone still breathing in the cabin: I keep dropping contraband ammo on 142.8 MHz, but my transponder requires Sgt. Elias’s confirmation and the final key pair to abort aerial incineration: [ __ - __ - 82 ]. Speak with Elias in the attic—he keeps the final torn page inside his coat!"',
    tornBottomPt: '✂ ─── [CARIMBO MILITAR CORTADO] ───',
    tornBottomEn: '✂ ─── [MILITARY STAMP SLICED OFF] ───',
    cluePt:
      'PISTA FINAL #6: Volte ao SÓTÃO e fale [E] com o SARGENTO ELIAS após reunir pistas ou negociar suprimentos com ele!',
    clueEn:
      'FINAL CLUE #6: Return to the ATTIC and talk [E] to SGT. ELIAS after gathering clues or trading supplies with him!'
  },
  {
    id: 'frag_elias_confession',
    pieceNumber: 6,
    cipherSlot: null,
    cipherDigits: null,
    titlePt: 'A Última Página de Elias (Pág. 6/6)',
    titleEn: 'Elias’s Final Torn Page (Page 6/6)',
    locPt: 'Entregue em mãos pelo Sargento Elias',
    locEn: 'Handed over by Sgt. Elias in the Attic',
    tornTopPt: '✂ ─── [METADE INFERIOR QUE ENCAIXA NA PÁGINA 1] ───',
    tornTopEn: '✂ ─── [LOWER HALF MATCHING TORN PAGE 1] ───',
    bodyPt:
      '"...Perdoe minha desconfiança, Operador. Com a perna estilhaçada no sótão, achei que você fosse um agente de limpeza enviado para me calar. Aqui está o rodapé assinado do Coronel Vilar com meu selo biométrico. As 6 partes se encaixam: código completo 49-17-82! Desça até o Rádio Militar na sala e transmita o Dossiê Eclipse agora!"',
    bodyEn:
      '"...Forgive my suspicion, Operator. With my leg shattered in this attic, I feared you were a cleanup agent sent to silence me. Here is Colonel Vilar’s signed footer with my biometric seal. All 6 pieces fit together: full code 49-17-82! Head down to the living-room Military Radio and broadcast the Eclipse Dossier now!"',
    tornBottomPt: '✂ ─── [QUEBRA-CABEÇA COMPLETO: CÓDIGO 49-17-82] ───',
    tornBottomEn: '✂ ─── [PUZZLE COMPLETE: CODE 49-17-82] ───',
    cluePt:
      'OBJETIVO FINAL: Vá ao RÁDIO MILITAR (142.8 MHz) na sala da cabana e pressione [E] para TRANSMITIR O DOSSIÊ e ZERAR A HISTÓRIA!',
    clueEn:
      'FINAL OBJECTIVE: Go to the MILITARY RADIO (142.8 MHz) in the cabin living room and press [E] to BROADCAST THE DOSSIER and BEAT THE STORY!'
  }
];

// Sistema de Conquistas Estruturado para Platina (100%):
// Ao desbloquear as 12 conquistas principais, o jogador obrigatoriamente zerou a historia, explorou tudo,
// evoluiu perks/uniformes, derrotou o chefe, dominou a cabana e sobreviveu ao Pesadelo — conquistando automaticamente a PLATINA!
export const ACHIEVEMENTS = [
  {
    id: 'first_blood',
    namePt: 'Primeiro Sangue',
    nameEn: 'First Blood',
    descPt: 'Elimine seu primeiro infectado na escuridão.',
    descEn: 'Eliminate your first infected in the dark.'
  },
  {
    id: 'carpenter',
    namePt: 'Mestre das Barricadas',
    nameEn: 'Barricade Master',
    descPt: 'Pregue 10 tábuas de proteção nas janelas ou portas.',
    descEn: 'Nail 10 protective planks across windows or doors.'
  },
  {
    id: 'power_restored',
    namePt: 'Energia de Emergência',
    nameEn: 'Emergency Power',
    descPt: 'Ligue ou abasteça o gerador diesel da cabana.',
    descEn: 'Start or refuel the cabin diesel generator.'
  },
  {
    id: 'air_drop',
    namePt: 'Sinal na Escuridão',
    nameEn: 'Signal in the Dark',
    descPt: 'Chame uma Queda de Suprimentos pelo Rádio Militar (142.8 MHz).',
    descEn: 'Call in a Supply Drop using the Military Radio (142.8 MHz).'
  },
  {
    id: 'elias_ally',
    namePt: 'Parceiro de Vigília',
    nameEn: 'Watchtower Partner',
    descPt: 'Descubra o Caderno Rasgado ao lado do Sargento Elias ou negocie munição com ele.',
    descEn: 'Find the Torn Field Book beside Sgt. Elias or trade supplies with him.'
  },
  {
    id: 'historian',
    namePt: 'Arquivista da Mata',
    nameEn: 'Woods Archivist',
    descPt: 'Encontre todos os 5 Diários de Sobreviventes na cabana e na mata.',
    descEn: 'Recover all 5 Survivor Diaries across the cabin and woods.'
  },
  {
    id: 'puzzle_solver',
    namePt: 'Quebra-Cabeça Montado',
    nameEn: 'Puzzle Reconstructed',
    descPt: 'Reúna todas as 6 páginas rasgadas do Dossiê Operação Eclipse.',
    descEn: 'Reassemble all 6 torn pages of the Operation Eclipse Dossier.'
  },
  {
    id: 'story_completed',
    namePt: 'Protocolo Eclipse (História Zerada)',
    nameEn: 'Eclipse Protocol (Story Cleared)',
    descPt: 'Transmita o código 49-17-82 no Rádio Militar e zere a história do jogo.',
    descEn: 'Transmit override code 49-17-82 on the Military Radio and beat the story.'
  },
  {
    id: 'dawn_survivor',
    namePt: 'Sobrevivente da Alvorada',
    nameEn: 'Dawn Survivor',
    descPt: 'Sobreviva aos 10 minutos completos da noite até o amanhecer.',
    descEn: 'Survive a full 10-minute night until dawn.'
  },
  {
    id: 'brute_slayer',
    namePt: 'Caçador de Gigantes',
    nameEn: 'Giant Slayer',
    descPt: 'Derrube um Brutamontes (Chefe).',
    descEn: 'Bring down a Brute boss.'
  },
  {
    id: 'perk_master',
    namePt: 'Operador de Elite',
    nameEn: 'Elite Operator',
    descPt: 'Alcance o Nível 3 e evolua pelo menos 2 níveis de Habilidades (libera uniformes táticos).',
    descEn: 'Reach Level 3 and upgrade at least 2 Perk ranks (unlocks tactical uniforms).'
  },
  {
    id: 'nightmare_dawn',
    namePt: 'Lenda do Pesadelo',
    nameEn: 'Nightmare Legend',
    descPt: 'Alcance o amanhecer na dificuldade Pesadelo ou Hardcore.',
    descEn: 'Reach dawn on Nightmare or Hardcore difficulty.'
  },
  {
    id: 'platinum_trophy',
    isPlatinum: true,
    namePt: 'PLATINA: LENDA DE SERRA NEGRA (100%)',
    nameEn: 'PLATINUM: LEGEND OF SERRA NEGRA (100%)',
    descPt: 'Conquiste todas as 12 conquistas, zere a história e desbloqueie 100% do jogo (libera traje Fantasma de Platina).',
    descEn: 'Unlock all 12 core achievements, beat the story and complete 100% of the game (unlocks Platinum Ghost uniform).'
  }
];

export const SKINS = {
  DEFAULT: {
    id: 'DEFAULT',
    namePt: 'Sobrevivente Civil',
    nameEn: 'Civilian Survivor',
    reqPt: 'Padrão inicial',
    reqEn: 'Default unlocked',
    sleeveHex: 0x3b4840,
    cuffHex: 0x262f29,
    gloveHex: 0xc29878,
    peerClothHex: 0x51645b,
    vestHex: 0x2b332e,
    helmetHex: 0x313b35,
    isUnlocked: () => true
  },
  RANGER: {
    id: 'RANGER',
    namePt: 'Guarda Florestal',
    nameEn: 'Forest Ranger',
    reqPt: 'Alcance o Nível 2',
    reqEn: 'Reach Level 2',
    sleeveHex: 0x4b5d38,
    cuffHex: 0x2e3b22,
    gloveHex: 0x3b3228,
    peerClothHex: 0x4b5d38,
    vestHex: 0x3a462b,
    helmetHex: 0x455834,
    isUnlocked: (d) => d.level >= 2
  },
  SPEC_OPS: {
    id: 'SPEC_OPS',
    namePt: 'Operador AXON Noturno',
    nameEn: 'AXON Night Operator',
    reqPt: 'Alcance Nível 3 ou elimine 10 infectados',
    reqEn: 'Reach Level 3 or eliminate 10 infected',
    sleeveHex: 0x1c2228,
    cuffHex: 0x101418,
    gloveHex: 0x23282e,
    peerClothHex: 0x222a33,
    vestHex: 0x151a20,
    helmetHex: 0x1b2129,
    isUnlocked: (d) => d.level >= 3 || d.totalKills >= 10
  },
  CRIMSON: {
    id: 'CRIMSON',
    namePt: 'Caçador Lua de Sangue',
    nameEn: 'Blood Moon Hunter',
    reqPt: 'Sobreviva até o Amanhecer ou 25 abates',
    reqEn: 'Survive until Dawn or 25 kills',
    sleeveHex: 0x5c1916,
    cuffHex: 0x2b0b0a,
    gloveHex: 0x261c1a,
    peerClothHex: 0x6e1e1a,
    vestHex: 0x361110,
    helmetHex: 0x471513,
    isUnlocked: (d) => d.dawnsSurvived >= 1 || d.totalKills >= 25
  },
  PLATINUM_GHOST: {
    id: 'PLATINUM_GHOST',
    namePt: '🏆 Fantasma de Platina (100%)',
    nameEn: '🏆 Platinum Ghost (100%)',
    reqPt: 'Platine o jogo (100% das conquistas + História Zerada)',
    reqEn: 'Earn the Platinum Trophy (100% achievements + Story Cleared)',
    sleeveHex: 0xd8dee9,
    cuffHex: 0xc9a23f,
    gloveHex: 0x2a303c,
    peerClothHex: 0xdce3ef,
    vestHex: 0x2e3542,
    helmetHex: 0xe5ebf5,
    isUnlocked: (d) => Array.isArray(d.achievements) && d.achievements.includes('platinum_trophy')
  }
};

export class ProgressionSystem {
  constructor() {
    this.data = this.load();
    this.onLevelUp = null;
    this.onAchievement = null;
    this.onPlatinum = null;
    this.checkPlatinum(true);
  }

  defaultState() {
    return {
      level: 1,
      xp: 0,
      skillPoints: 0,
      perks: {
        vitality: 0,
        iron_lungs: 0,
        quick_hands: 0,
        gunslinger: 0,
        brutal_strike: 0,
        pack_mule: 0
      },
      totalKills: 0,
      planksBuilt: 0,
      dawnsSurvived: 0,
      selectedSkin: 'DEFAULT',
      notesFound: [],
      storyFragments: [],
      storyCompleted: false,
      achievements: []
    };
  }

  load() {
    const base = this.defaultState();
    try {
      if (typeof localStorage === 'undefined') return base;
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        perks: { ...base.perks, ...(parsed.perks || {}) },
        notesFound: Array.isArray(parsed.notesFound) ? parsed.notesFound : [],
        storyFragments: Array.isArray(parsed.storyFragments) ? parsed.storyFragments : [],
        storyCompleted: Boolean(parsed.storyCompleted),
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : []
      };
    } catch (_err) {
      return base;
    }
  }

  save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(this.data));
      }
    } catch (_err) {
      // Sem bloqueio em ambientes restritos
    }
  }

  xpForNextLevel(lvl = this.data.level) {
    return Math.round(100 + (lvl - 1) * 65);
  }

  totalPerkRanks() {
    return Object.values(this.data.perks || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
  }

  checkPerkMasterAchievement() {
    if (this.data.level >= 3 && this.totalPerkRanks() >= 2) {
      this.unlockAchievement('perk_master');
    }
  }

  addXP(amount) {
    const gain = Math.max(1, Math.round(amount));
    this.data.xp += gain;
    let leveledUp = false;
    while (this.data.xp >= this.xpForNextLevel(this.data.level)) {
      this.data.xp -= this.xpForNextLevel(this.data.level);
      this.data.level += 1;
      this.data.skillPoints += 1;
      leveledUp = true;
    }
    this.checkPerkMasterAchievement();
    this.save();
    if (leveledUp && this.onLevelUp) {
      this.onLevelUp(this.data.level);
    }
    return leveledUp;
  }

  addXp(amount) {
    return this.addXP(amount);
  }

  getPerkLevel(perkId) {
    return this.data.perks[perkId] || 0;
  }

  upgradePerk(perkId) {
    const def = PERKS[perkId];
    if (!def || this.data.skillPoints <= 0) return false;
    const cur = this.getPerkLevel(perkId);
    if (cur >= def.maxLevel) return false;
    this.data.perks[perkId] = cur + 1;
    this.data.skillPoints -= 1;
    this.checkPerkMasterAchievement();
    this.save();
    return true;
  }

  getModifiers() {
    const p = this.data.perks;
    return {
      maxHealth: CONFIG.PLAYER_HEALTH + (p.vitality || 0) * 15,
      maxStamina: CONFIG.PLAYER_STAMINA + (p.vitality || 0) * 12,
      staminaCostMult: Math.max(0.5, 1 - (p.iron_lungs || 0) * 0.15),
      moveSpeedMult: 1 + (p.iron_lungs || 0) * 0.05,
      noiseMult: Math.max(0.65, 1 - (p.iron_lungs || 0) * 0.08),
      actionSpeedMult: 1 + (p.quick_hands || 0) * 0.18,
      rangedDamageMult: 1 + (p.gunslinger || 0) * 0.12,
      spreadMult: Math.max(0.45, 1 - (p.gunslinger || 0) * 0.18),
      meleeDamageMult: 1 + (p.brutal_strike || 0) * 0.18,
      shoveForceMult: 1 + (p.brutal_strike || 0) * 0.25,
      maxWeight: CONFIG.MAX_CARRY_WEIGHT + (p.pack_mule || 0) * 4.5,
      batteryDrainMult: Math.max(0.45, 1 - (p.pack_mule || 0) * 0.18),
      barricadeHpMult: 1 + (p.pack_mule || 0) * 0.18
    };
  }

  collectNote(noteId) {
    const note = LORE_NOTES.find((n) => n.id === noteId);
    if (!note) return null;
    const isNew = !this.data.notesFound.includes(noteId);
    if (isNew) {
      this.data.notesFound.push(noteId);
      this.addXP(45);
      if (this.data.notesFound.length >= LORE_NOTES.length) {
        this.unlockAchievement('historian');
      }
      this.save();
    }
    return { note, isNew };
  }

  hasStoryFragment(fragId) {
    return this.data.storyFragments.includes(fragId);
  }

  collectStoryFragment(fragId) {
    const fragment = STORY_FRAGMENTS.find((f) => f.id === fragId);
    if (!fragment) return null;
    const isNew = !this.data.storyFragments.includes(fragId);
    if (isNew) {
      this.data.storyFragments.push(fragId);
      this.addXP(65);
      if (fragId === 'frag_elias_book' || fragId === 'frag_elias_confession') {
        this.unlockAchievement('elias_ally');
      }
      if (this.data.storyFragments.length >= STORY_FRAGMENTS.length) {
        this.unlockAchievement('puzzle_solver');
      }
      this.save();
    }
    return {
      fragment,
      isNew,
      allCollected: this.data.storyFragments.length >= STORY_FRAGMENTS.length
    };
  }

  getReconstructedCipher() {
    const slots = ['__', '__', '__'];
    for (const frag of STORY_FRAGMENTS) {
      if (frag.cipherSlot !== null && frag.cipherDigits && this.hasStoryFragment(frag.id)) {
        slots[frag.cipherSlot] = frag.cipherDigits;
      }
    }
    if (this.data.storyFragments.length >= STORY_FRAGMENTS.length) {
      return STORY_META.overrideCode;
    }
    return slots.join('-');
  }

  canCompleteStory() {
    return this.data.storyFragments.length >= STORY_FRAGMENTS.length && !this.data.storyCompleted;
  }

  completeStory() {
    if (this.data.storyFragments.length < STORY_FRAGMENTS.length) return false;
    const firstTime = !this.data.storyCompleted;
    this.data.storyCompleted = true;
    if (firstTime) {
      this.addXP(250);
    }
    this.unlockAchievement('puzzle_solver');
    this.unlockAchievement('story_completed');
    this.save();
    return firstTime;
  }

  recordKill(classKey = 'WALKER') {
    this.data.totalKills += 1;
    this.unlockAchievement('first_blood');
    if (classKey === 'BRUTE') {
      this.unlockAchievement('brute_slayer');
    }
    this.save();
  }

  recordPlankBuilt() {
    this.data.planksBuilt += 1;
    if (this.data.planksBuilt >= 10) {
      this.unlockAchievement('carpenter');
    }
    this.save();
  }

  recordDawnSurvived() {
    this.data.dawnsSurvived += 1;
    this.unlockAchievement('dawn_survivor');
    this.save();
  }

  isPlatinumUnlocked() {
    return this.data.achievements.includes('platinum_trophy');
  }

  checkPlatinum(silent = false) {
    if (this.data.achievements.includes('platinum_trophy')) return false;
    const coreList = ACHIEVEMENTS.filter((a) => !a.isPlatinum);
    const allCoreDone = coreList.every((a) => this.data.achievements.includes(a.id));
    if (!allCoreDone) return false;

    const platDef = ACHIEVEMENTS.find((a) => a.id === 'platinum_trophy');
    if (!platDef) return false;
    this.data.achievements.push('platinum_trophy');
    this.data.xp += 500;
    while (this.data.xp >= this.xpForNextLevel(this.data.level)) {
      this.data.xp -= this.xpForNextLevel(this.data.level);
      this.data.level += 1;
      this.data.skillPoints += 1;
    }
    this.save();
    if (!silent) {
      if (this.onAchievement) this.onAchievement(platDef);
      if (this.onPlatinum) this.onPlatinum(platDef);
    }
    return true;
  }

  unlockAchievement(id) {
    if (this.data.achievements.includes(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    if (def.isPlatinum) return this.checkPlatinum(false);

    this.data.achievements.push(id);
    this.save();
    if (this.onAchievement) this.onAchievement(def);
    this.checkPlatinum(false);
    return true;
  }

  getCompletionSummary() {
    const coreList = ACHIEVEMENTS.filter((a) => !a.isPlatinum);
    const coreUnlocked = coreList.filter((a) => this.data.achievements.includes(a.id)).length;
    const hasPlatinum = this.isPlatinumUnlocked();
    const skinsList = Object.values(SKINS);
    const skinsUnlocked = skinsList.filter((s) => s.isUnlocked(this.data)).length;
    const pct = hasPlatinum ? 100 : Math.min(99, Math.round((coreUnlocked / coreList.length) * 100));
    return {
      coreUnlocked,
      coreTotal: coreList.length,
      totalUnlocked: this.data.achievements.length,
      totalAchievements: ACHIEVEMENTS.length,
      hasPlatinum,
      storyCount: this.data.storyFragments.length,
      storyTotal: STORY_FRAGMENTS.length,
      storyCompleted: Boolean(this.data.storyCompleted),
      notesCount: this.data.notesFound.length,
      notesTotal: LORE_NOTES.length,
      skinsUnlocked,
      skinsTotal: skinsList.length,
      percent: pct
    };
  }

  getSelectedSkin() {
    const id = this.data.selectedSkin || 'DEFAULT';
    const def = SKINS[id] || SKINS.DEFAULT;
    return def.isUnlocked(this.data) ? def : SKINS.DEFAULT;
  }

  selectSkin(skinId) {
    const def = SKINS[skinId];
    if (!def || !def.isUnlocked(this.data)) return false;
    this.data.selectedSkin = skinId;
    this.save();
    return true;
  }

  resetForHardcoreDeath() {
    const keptAchievements = [...this.data.achievements];
    const keptNotes = [...this.data.notesFound];
    const keptFragments = [...this.data.storyFragments];
    const keptStoryDone = Boolean(this.data.storyCompleted);
    this.data = this.defaultState();
    this.data.achievements = keptAchievements;
    this.data.notesFound = keptNotes;
    this.data.storyFragments = keptFragments;
    this.data.storyCompleted = keptStoryDone;
    this.save();
  }
}
