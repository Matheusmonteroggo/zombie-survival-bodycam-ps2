import * as THREE from 'three';
import { applyBoxWorldUVs } from './utils.js?v=1.6.2';

export const RARITY_TIERS = {
  COMMON: {
    id: 'COMMON',
    colorHex: '#a8b2a8',
    threeColor: 0xa8b2a8,
    cabinWeight: 54,
    poiWeight: 32
  },
  UNCOMMON: {
    id: 'UNCOMMON',
    colorHex: '#6fc276',
    threeColor: 0x6fc276,
    cabinWeight: 28,
    poiWeight: 30
  },
  RARE: {
    id: 'RARE',
    colorHex: '#5ca0f2',
    threeColor: 0x5ca0f2,
    cabinWeight: 13,
    poiWeight: 22
  },
  EPIC: {
    id: 'EPIC',
    colorHex: '#b67ff2',
    threeColor: 0xb67ff2,
    cabinWeight: 4,
    poiWeight: 11
  },
  LEGENDARY: {
    id: 'LEGENDARY',
    colorHex: '#f2c94c',
    threeColor: 0xf2c94c,
    cabinWeight: 1,
    poiWeight: 5
  }
};

export const ITEMS = {
  plank: {
    id: 'plank',
    namePt: 'Tábua de Madeira',
    nameEn: 'Wood Plank',
    descPt: 'Tábua resistente de pinho usada para pregar e reforçar barricadas em janelas e portas (1 a 5 tábuas).',
    descEn: 'Sturdy pine plank used to build and reinforce barricades on windows and doors (1 to 5 planks).',
    category: 'material',
    rarity: 'COMMON',
    weight: 1.4,
    maxStack: 8,
    equippable: true
  },
  nails: {
    id: 'nails',
    namePt: 'Caixa de Pregos',
    nameEn: 'Box of Nails',
    descPt: 'Pregos de ferro para fixar tábuas (2 pregos por tábua) e consertar barricadas danificadas.',
    descEn: 'Iron nails used to fasten planks (2 nails per plank) and repair damaged barricades.',
    category: 'material',
    rarity: 'COMMON',
    weight: 0.12,
    maxStack: 30,
    equippable: false
  },
  scrap: {
    id: 'scrap',
    namePt: 'Sucata Metálica',
    nameEn: 'Metal Scrap',
    descPt: 'Engrenagens e chapas metálicas reaproveitáveis para reparos improvisados e futuras armadilhas.',
    descEn: 'Salvaged gears and metal plates useful for makeshift repairs and future traps.',
    category: 'material',
    rarity: 'COMMON',
    weight: 0.6,
    maxStack: 10,
    equippable: false
  },
  hammer: {
    id: 'hammer',
    namePt: 'Martelo de Carpinteiro',
    nameEn: 'Carpenter Claw Hammer',
    descPt: 'Martelo forjado com orelha curva: prega/repara tábuas (+45% vel.) e desfere golpes contundentes em zumbis (38 dano).',
    descEn: 'Forged claw hammer: nails/repairs planks (+45% speed) and strikes zombies (38 dmg).',
    category: 'tool',
    rarity: 'UNCOMMON',
    weight: 1.2,
    maxStack: 1,
    maxDurability: 100,
    barricadeSpeedMult: 1.45,
    zombieDamage: 38,
    reach: 2.15,
    swingCooldown: 0.50,
    staminaCost: 9,
    equippable: true
  },
  combat_knife: {
    id: 'combat_knife',
    namePt: 'Faca Tática Bowie',
    nameEn: 'Bowie Combat Knife',
    descPt: 'Faca militar afiada de ataques rápidos e baixo custo de fôlego (34 dano, alta velocidade).',
    descEn: 'Sharp military knife with fast slashes and low stamina cost (34 dmg, high speed).',
    category: 'melee',
    rarity: 'UNCOMMON',
    weight: 0.55,
    maxStack: 1,
    maxDurability: 110,
    barricadeDamage: 18,
    zombieDamage: 34,
    reach: 2.0,
    swingCooldown: 0.32,
    staminaCost: 5,
    equippable: true
  },
  crowbar: {
    id: 'crowbar',
    namePt: 'Pé de Cabra',
    nameEn: 'Crowbar',
    descPt: 'Barra sextavada de aço forjado: alto impacto contra zumbis (54 dano, atordoa) e arranca tábuas rápido [X].',
    descEn: 'Hexagonal forged steel prybar: heavy zombie impact (54 dmg, stagger) and pries planks fast [X].',
    category: 'melee',
    rarity: 'UNCOMMON',
    weight: 2.1,
    maxStack: 1,
    maxDurability: 120,
    barricadeDamage: 38,
    zombieDamage: 54,
    reach: 2.35,
    swingCooldown: 0.56,
    staminaCost: 12,
    equippable: true
  },
  fire_axe: {
    id: 'fire_axe',
    namePt: 'Machado de Incêndio',
    nameEn: 'Firefighter Axe',
    descPt: 'Machado pesado de duas mãos: golpe devastador em arco (90 dano, decepa cabeças em críticos) e destrói obstáculos.',
    descEn: 'Heavy two-handed rescue axe: devastating cleave (90 dmg, decapitates on crits) and smashes obstacles.',
    category: 'melee',
    rarity: 'RARE',
    weight: 3.2,
    maxStack: 1,
    maxDurability: 140,
    barricadeDamage: 65,
    zombieDamage: 90,
    cleaveCount: 2,
    reach: 2.55,
    swingCooldown: 0.76,
    staminaCost: 18,
    equippable: true
  },
  bandage: {
    id: 'bandage',
    namePt: 'Bandagem Estéril',
    nameEn: 'Sterile Bandage',
    descPt: 'Rolo de gaze hospitalar: estanca SANGRAMENTO imediatamente e restaura +28 de Vida.',
    descEn: 'Hospital gauze roll: stops BLEEDING immediately and restores +28 Health.',
    category: 'consumable',
    rarity: 'COMMON',
    weight: 0.2,
    maxStack: 6,
    equippable: true,
    effects: { health: 28, curesBleed: true }
  },
  painkillers: {
    id: 'painkillers',
    namePt: 'Analgésicos',
    nameEn: 'Painkillers',
    descPt: 'Frasco âmbar de comprimidos: alivia a dor aguda, restaurando +40 de Vida e +25 de Stamina.',
    descEn: 'Amber pill bottle: relieves acute pain, restoring +40 Health and +25 Stamina.',
    category: 'consumable',
    rarity: 'UNCOMMON',
    weight: 0.25,
    maxStack: 4,
    equippable: true,
    effects: { health: 40, stamina: 25 }
  },
  medkit: {
    id: 'medkit',
    namePt: 'Kit de Primeiros Socorros',
    nameEn: 'First Aid Kit',
    descPt: 'Maleta médica rígida: estanca SANGRAMENTO e restaura +75 de Vida.',
    descEn: 'Hard-shell medical case: stops BLEEDING and restores +75 Health.',
    category: 'consumable',
    rarity: 'RARE',
    weight: 1.1,
    maxStack: 2,
    equippable: true,
    effects: { health: 75, curesBleed: true }
  },
  trauma_kit: {
    id: 'trauma_kit',
    namePt: 'Kit Cirúrgico Militar',
    nameEn: 'Military Trauma Kit',
    descPt: 'Maleta cirúrgica lendária: estanca SANGRAMENTO e restaura 100% da Vida e 100% da Stamina!',
    descEn: 'Legendary surgical case: stops BLEEDING and restores 100% Health and 100% Stamina!',
    category: 'consumable',
    rarity: 'LEGENDARY',
    weight: 1.4,
    maxStack: 2,
    equippable: true,
    effects: { health: 100, stamina: 100, curesBleed: true }
  },
  canned_food: {
    id: 'canned_food',
    namePt: 'Feijão Enlatado',
    nameEn: 'Canned Beans',
    descPt: 'Refeição conservada em lata com lacre metálico. Restaura +42 de Nutrição e +8 de Vida.',
    descEn: 'Preserved tin meal with pull-tab lid. Restores +42 Hunger and +8 Health.',
    category: 'consumable',
    rarity: 'COMMON',
    weight: 0.55,
    maxStack: 5,
    equippable: true,
    effects: { hunger: 42, health: 8 }
  },
  water: {
    id: 'water',
    namePt: 'Garrafa de Água',
    nameEn: 'Water Bottle',
    descPt: 'Água mineral potável filtrada. Restaura +52 de Hidratação e +15 de Stamina.',
    descEn: 'Filtered drinking water. Restores +52 Thirst and +15 Stamina.',
    category: 'consumable',
    rarity: 'COMMON',
    weight: 0.6,
    maxStack: 5,
    equippable: true,
    effects: { thirst: 52, stamina: 15 }
  },
  energy_drink: {
    id: 'energy_drink',
    namePt: 'Energético Taurina',
    nameEn: 'Energy Drink',
    descPt: 'Lata energética: restaura +35 de Hidratação, +70 de Stamina e acelera recuperação de fôlego.',
    descEn: 'Energy can: restores +35 Thirst, +70 Stamina and boosts stamina recovery.',
    category: 'consumable',
    rarity: 'UNCOMMON',
    weight: 0.4,
    maxStack: 5,
    equippable: true,
    effects: { thirst: 35, stamina: 70, adrenalineSec: 8 }
  },
  mre: {
    id: 'mre',
    namePt: 'Ração Militar MRE',
    nameEn: 'Military MRE Ration',
    descPt: 'Pacote calórico selado a vácuo: restaura +85 de Nutrição, +25 de Hidratação e +20 de Vida.',
    descEn: 'Vacuum-sealed combat ration: restores +85 Hunger, +25 Thirst and +20 Health.',
    category: 'consumable',
    rarity: 'RARE',
    weight: 0.85,
    maxStack: 3,
    equippable: true,
    effects: { hunger: 85, thirst: 25, health: 20 }
  },
  adrenaline: {
    id: 'adrenaline',
    namePt: 'Injetor de Adrenalina',
    nameEn: 'Adrenaline Auto-Injector',
    descPt: 'Seringa tática pressurizada: restaura 100% da Stamina, +20 de Vida e concede 20s de fôlego infinito!',
    descEn: 'Pressurized tactical syringe: restores 100% Stamina, +20 Health and grants 20s of infinite sprint!',
    category: 'consumable',
    rarity: 'EPIC',
    weight: 0.3,
    maxStack: 3,
    equippable: true,
    effects: { stamina: 100, health: 20, adrenalineSec: 20 }
  },
  battery: {
    id: 'battery',
    namePt: 'Pilhas Alcalinas AA',
    nameEn: 'AA Alkaline Batteries',
    descPt: 'Par de células alcalinas de alta densidade: recarrega +50% da lanterna (use ou aperte [R]).',
    descEn: 'Pair of high-density alkaline cells: recharges +50% flashlight battery (use or press [R]).',
    category: 'consumable',
    rarity: 'COMMON',
    weight: 0.18,
    maxStack: 8,
    equippable: true,
    effects: { battery: 50 }
  },
  heavy_battery: {
    id: 'heavy_battery',
    namePt: 'Bateria Lítio 6V Industrial',
    nameEn: '6V Heavy Lithium Battery',
    descPt: 'Bateria industrial de terminais duplos: recarrega 100% da bateria da lanterna imediatamente.',
    descEn: 'Dual-terminal industrial battery: recharges 100% of the flashlight battery immediately.',
    category: 'consumable',
    rarity: 'RARE',
    weight: 0.35,
    maxStack: 4,
    equippable: true,
    effects: { battery: 100 }
  },
  ammo_9mm: {
    id: 'ammo_9mm',
    namePt: 'Munição 9mm Parabellum',
    nameEn: '9mm Parabellum Ammo',
    descPt: 'Cartuchos 9mm jaquetados compatíveis com a Pistola Tática e a Submetralhadora 9mm.',
    descEn: 'FMJ 9mm cartridges compatible with the Tactical Pistol and 9mm SMG.',
    category: 'ammo',
    rarity: 'UNCOMMON',
    weight: 0.03,
    maxStack: 60,
    equippable: false
  },
  ammo_shells: {
    id: 'ammo_shells',
    namePt: 'Cartuchos Calibre 12',
    nameEn: '12-Gauge Buckshot Shells',
    descPt: 'Cartuchos de chumbo grosso para a Espingarda Pump Calibre 12.',
    descEn: '12-gauge buckshot shells for the Pump Shotgun.',
    category: 'ammo',
    rarity: 'RARE',
    weight: 0.06,
    maxStack: 32,
    equippable: false
  },
  ammo_rifle: {
    id: 'ammo_rifle',
    namePt: 'Munição .308 Winchester',
    nameEn: '.308 Winchester Ammo',
    descPt: 'Cartuchos de alta velocidade e penetração para o Rifle de Caça .308.',
    descEn: 'High-velocity piercing cartridges for the .308 Hunting Rifle.',
    category: 'ammo',
    rarity: 'RARE',
    weight: 0.05,
    maxStack: 30,
    equippable: false
  },
  pistol_9mm: {
    id: 'pistol_9mm',
    namePt: 'Pistola Tática 9mm',
    nameEn: '9mm Tactical Pistol',
    descPt: 'Semiautomática precisa (12 tiros, 36 dano, 2.4x headshot). Clique Esq atira • [R] recarrega.',
    descEn: 'Accurate semi-auto sidearm (12 rounds, 36 dmg, 2.4x headshot). L-Click fire • [R] reload.',
    category: 'weapon',
    rarity: 'EPIC',
    weight: 1.3,
    maxStack: 1,
    maxDurability: 140,
    magSize: 12,
    ammoType: 'ammo_9mm',
    fireRate: 0.21,
    reloadTime: 1.25,
    damage: 36,
    pellets: 1,
    spread: 0.011,
    range: 55,
    noiseRadius: 36,
    equippable: true
  },
  smg_9mm: {
    id: 'smg_9mm',
    namePt: 'Submetralhadora 9mm',
    nameEn: '9mm Tactical SMG',
    descPt: 'Disparo automático de alta cadência (28 tiros, 24 dano). Segure Clique Esq para rajada • [R] recarrega.',
    descEn: 'High-rate automatic SMG (28 rounds, 24 dmg). Hold L-Click for burst • [R] reload.',
    category: 'weapon',
    rarity: 'EPIC',
    weight: 2.6,
    maxStack: 1,
    maxDurability: 150,
    magSize: 28,
    ammoType: 'ammo_9mm',
    fireRate: 0.105,
    reloadTime: 1.45,
    damage: 24,
    pellets: 1,
    spread: 0.028,
    range: 44,
    autoFire: true,
    noiseRadius: 42,
    equippable: true
  },
  shotgun_12g: {
    id: 'shotgun_12g',
    namePt: 'Espingarda Pump Cal. 12',
    nameEn: '12-Gauge Pump Shotgun',
    descPt: 'Devastadora a curta distância (6 cartuchos, 8×20 = 160 dano total, empurrão pesado). [R] recarrega.',
    descEn: 'Devastating close-quarters pump shotgun (6 shells, 8×20 = 160 total dmg). [R] reload.',
    category: 'weapon',
    rarity: 'LEGENDARY',
    weight: 3.6,
    maxStack: 1,
    maxDurability: 130,
    magSize: 6,
    ammoType: 'ammo_shells',
    fireRate: 0.78,
    reloadTime: 1.65,
    damage: 20,
    pellets: 8,
    spread: 0.068,
    range: 32,
    noiseRadius: 52,
    equippable: true
  },
  hunting_rifle: {
    id: 'hunting_rifle',
    namePt: 'Rifle de Caça .308',
    nameEn: '.308 Hunting Rifle',
    descPt: 'Rifle de ferrolho com luneta: altíssimo impacto (5 tiros, 118 dano, perfura até 2 alvos!). [R] recarrega.',
    descEn: 'Scoped bolt-action rifle: massive impact (5 rounds, 118 dmg, pierces 2 targets!). [R] reload.',
    category: 'weapon',
    rarity: 'LEGENDARY',
    weight: 3.9,
    maxStack: 1,
    maxDurability: 130,
    magSize: 5,
    ammoType: 'ammo_rifle',
    fireRate: 0.92,
    reloadTime: 1.70,
    damage: 118,
    pellets: 1,
    pierce: 2,
    spread: 0.003,
    range: 88,
    noiseRadius: 58,
    equippable: true
  },
  bear_trap: {
    id: 'bear_trap',
    namePt: 'Armadilha de Urso',
    nameEn: 'Steel Bear Trap',
    descPt: 'Clique Esquerdo no chão para armar: prende o zumbi por 4.5s causando 135 de dano! Reutilizável com [E].',
    descEn: 'Left-Click on ground to set: pins a zombie for 4.5s dealing 135 dmg! Reusable with [E].',
    category: 'trap',
    trapType: 'bear',
    rarity: 'RARE',
    weight: 2.2,
    maxStack: 3,
    equippable: true
  },
  spike_trap: {
    id: 'spike_trap',
    namePt: 'Estacas Afiadas',
    nameEn: 'Wooden Spike Trap',
    descPt: 'Clique Esquerdo no chão para posicionar: reduz velocidade dos zumbis em 60% e causa sangramento contínuo.',
    descEn: 'Left-Click on ground to place: slows zombies by 60% and deals continuous impaling damage.',
    category: 'trap',
    trapType: 'spikes',
    rarity: 'UNCOMMON',
    weight: 1.8,
    maxStack: 4,
    equippable: true
  },
  nail_bat: {
    id: 'nail_bat',
    namePt: 'Taco com Pregos',
    nameEn: 'Spiked Baseball Bat',
    descPt: 'Taco de madeira maciça atravessado por pregos tortos: ótimo atordoamento e sangramento (48 dano).',
    descEn: 'Hardwood bat studded with bent iron nails: heavy stagger and bleeding (48 dmg).',
    category: 'melee',
    rarity: 'UNCOMMON',
    weight: 1.9,
    maxStack: 1,
    maxDurability: 115,
    barricadeDamage: 28,
    zombieDamage: 48,
    reach: 2.32,
    swingCooldown: 0.52,
    staminaCost: 10,
    equippable: true
  },
  machete: {
    id: 'machete',
    namePt: 'Facão de Mato',
    nameEn: 'Jungle Machete',
    descPt: 'Lâmina pesada de aço carbono: cortes velozes letais capazes de amputar membros (64 dano).',
    descEn: 'Heavy carbon-steel blade: fast lethal slashes capable of severing limbs (64 dmg).',
    category: 'melee',
    rarity: 'RARE',
    weight: 1.25,
    maxStack: 1,
    maxDurability: 125,
    barricadeDamage: 34,
    zombieDamage: 64,
    canSeverLimb: true,
    reach: 2.22,
    swingCooldown: 0.43,
    staminaCost: 9,
    equippable: true
  },
  molotov: {
    id: 'molotov',
    namePt: 'Coquetel Molotov',
    nameEn: 'Molotov Cocktail',
    descPt: 'Garrafa incendiária artesanal: Clique Esquerdo arremessa e cria área de chamas intensas por 7.5s!',
    descEn: 'Improvised incendiary bottle: Left-Click throws and ignites a roaring fire zone for 7.5s!',
    category: 'throwable',
    throwKind: 'molotov',
    rarity: 'RARE',
    weight: 0.75,
    maxStack: 4,
    equippable: true
  },
  frag_grenade: {
    id: 'frag_grenade',
    namePt: 'Granada M67 Frag',
    nameEn: 'M67 Frag Grenade',
    descPt: 'Granada militar de fragmentação: Clique Esquerdo arremessa (detona em 2.1s com 190 dano em área!).',
    descEn: 'Military fragmentation grenade: Left-Click throws (detonates in 2.1s dealing 190 AoE dmg!).',
    category: 'throwable',
    throwKind: 'grenade',
    rarity: 'EPIC',
    weight: 0.55,
    maxStack: 4,
    equippable: true
  },
  fuel_can: {
    id: 'fuel_can',
    namePt: 'Galão de Gasolina',
    nameEn: 'Gasoline Jerrycan',
    descPt: 'Combustível inflamável (+65% tanque): interaja com [E] no Gerador da Cabana para abastecer os holofotes.',
    descEn: 'Flammable fuel (+65% tank): press [E] at the Cabin Generator to power perimeter floodlights.',
    category: 'utility',
    rarity: 'UNCOMMON',
    weight: 2.0,
    maxStack: 2,
    equippable: true
  },
  barbed_wire: {
    id: 'barbed_wire',
    namePt: 'Rolo de Arame Farpado',
    nameEn: 'Barbed Wire Coil',
    descPt: 'Reforça janelas e portas barricadas ([B] ou [E]): fere e desacelera zumbis que tentam quebrar as tábuas!',
    descEn: 'Reinforces barricaded doors/windows ([B] or [E]): damages and slows zombies attacking planks!',
    category: 'material',
    rarity: 'UNCOMMON',
    weight: 1.5,
    maxStack: 4,
    equippable: true
  }
};

// Normaliza def.type em todos os itens para leitura uniforme entre Combate, Animacoes e Inventario
for (const itemKey of Object.keys(ITEMS)) {
  const d = ITEMS[itemKey];
  if (d.magSize) {
    d.type = 'ranged';
  } else if (d.category === 'trap') {
    d.type = 'trap';
  } else if (d.category === 'throwable') {
    d.type = 'throwable';
  } else if (d.category === 'consumable') {
    d.type = 'consumable';
  } else if (d.category === 'tool') {
    d.type = 'tool';
  } else if (d.zombieDamage) {
    d.type = 'melee';
  } else {
    d.type = d.category || 'material';
  }
}

let sharedItemMaterials = null;

export function getSharedItemMaterials(textures) {
  if (sharedItemMaterials) return sharedItemMaterials;
  sharedItemMaterials = {
    wood: new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      color: 0xc59d70,
      roughness: 0.82,
      flatShading: true
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      color: 0x6b472d,
      roughness: 0.84,
      flatShading: true
    }),
    walnutGrip: new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      color: 0x4e3220,
      roughness: 0.78,
      flatShading: true
    }),
    steel: new THREE.MeshStandardMaterial({
      map: textures.brushedMetal,
      color: 0xa2acb2,
      roughness: 0.38,
      metalness: 0.62,
      flatShading: true
    }),
    chromeSteel: new THREE.MeshStandardMaterial({
      map: textures.brushedMetal,
      color: 0xe8eff5,
      roughness: 0.32,
      metalness: 0.38,
      flatShading: true
    }),
    gunMetal: new THREE.MeshStandardMaterial({
      map: textures.brushedMetal,
      color: 0x3b4046,
      roughness: 0.36,
      metalness: 0.72,
      flatShading: true
    }),
    polymerDark: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0x23272a,
      roughness: 0.68,
      metalness: 0.22,
      flatShading: true
    }),
    boreBlack: new THREE.MeshBasicMaterial({
      color: 0x070809
    }),
    tritiumSight: new THREE.MeshBasicMaterial({
      color: 0x69ff7a
    }),
    syringeFluid: new THREE.MeshStandardMaterial({
      color: 0xf5b938,
      emissive: 0x6b4608,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      flatShading: true
    }),
    glassTube: new THREE.MeshStandardMaterial({
      color: 0xd7eef7,
      transparent: true,
      opacity: 0.52,
      roughness: 0.15,
      flatShading: true
    }),
    redPaint: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0xc2362d,
      roughness: 0.48,
      flatShading: true
    }),
    greenMed: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0x347548,
      roughness: 0.52,
      flatShading: true
    }),
    oliveTac: new THREE.MeshStandardMaterial({
      map: textures.fabricDirty,
      color: 0x4b573e,
      roughness: 0.76,
      flatShading: true
    }),
    whiteClean: new THREE.MeshStandardMaterial({
      map: textures.fabricDirty,
      color: 0xebe9e1,
      roughness: 0.78,
      flatShading: true
    }),
    goldBrass: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0xdfb144,
      roughness: 0.32,
      metalness: 0.68,
      flatShading: true
    }),
    copperTip: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0xc87441,
      roughness: 0.34,
      metalness: 0.64,
      flatShading: true
    }),
    blueCan: new THREE.MeshStandardMaterial({
      map: textures.paintedEnamel,
      color: 0x2f63a6,
      roughness: 0.40,
      metalness: 0.32,
      flatShading: true
    }),
    tanRation: new THREE.MeshStandardMaterial({
      map: textures.fabricDirty,
      color: 0x9e8863,
      roughness: 0.85,
      flatShading: true
    }),
    waterBottle: new THREE.MeshStandardMaterial({
      color: 0x7bc0e3,
      transparent: true,
      opacity: 0.78,
      roughness: 0.18,
      flatShading: true
    }),
    amberBottle: new THREE.MeshStandardMaterial({
      color: 0xc97626,
      transparent: true,
      opacity: 0.88,
      roughness: 0.26,
      flatShading: true
    }),
    sleeveFabric: new THREE.MeshStandardMaterial({
      map: textures.fabricDirty,
      color: 0x3b443b,
      roughness: 0.9,
      flatShading: true
    }),
    gloveFabric: new THREE.MeshStandardMaterial({
      color: 0x23272a,
      roughness: 0.72,
      metalness: 0.18,
      flatShading: true
    }),
    skinTone: new THREE.MeshStandardMaterial({
      color: 0xc69874,
      roughness: 0.78,
      flatShading: true
    })
  };
  return sharedItemMaterials;
}

// Cria mao/antebraco low-poly PS2 (luva tatica sem dedos + manga da jaqueta) para segurar o item em 1a pessoa
export function createFirstPersonHandMesh(textures) {
  const m = getSharedItemMaterials(textures);
  const handGroup = new THREE.Group();

  // Manga da jaqueta (antebraco vindo da direita/baixo)
  const sleeve = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.076, 0.24),
    m.sleeveFabric
  );
  sleeve.position.set(0.025, -0.055, 0.16);
  sleeve.rotation.set(-0.22, -0.14, 0);

  // Punho da luva tatica escura
  const glovePalm = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.068, 0.078),
    m.gloveFabric
  );
  glovePalm.position.set(0.008, -0.028, 0.032);

  // Dedos curvados envolvendo a empunhadura
  const fingers = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.054, 0.044),
    m.skinTone
  );
  fingers.position.set(-0.014, -0.024, 0.005);

  // Polegar apoiado na lateral superior
  const thumb = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.024, 0.052),
    m.skinTone
  );
  thumb.position.set(-0.022, 0.008, 0.024);
  thumb.rotation.y = 0.35;

  handGroup.add(sleeve, glovePalm, fingers, thumb);
  return handGroup;
}

export function applyOperativeSkinToHands(textures, skinDef) {
  if (!skinDef) return;
  const m = getSharedItemMaterials(textures);
  if (m.sleeveFabric && skinDef.sleeveHex !== undefined) {
    m.sleeveFabric.color.setHex(skinDef.sleeveHex);
  }
  if (m.gloveFabric && skinDef.gloveHex !== undefined) {
    m.gloveFabric.color.setHex(skinDef.gloveHex);
  }
}

// Mao esquerda low-poly PS2 para animacoes bimanuais (enfaixar braco, abrir tampa, bombear Cal. 12, recarregar, machado)
export function createLeftHandMesh(textures) {
  const m = getSharedItemMaterials(textures);
  const handGroup = new THREE.Group();

  const sleeve = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.076, 0.25),
    m.sleeveFabric
  );
  sleeve.position.set(-0.025, -0.050, 0.16);
  sleeve.rotation.set(-0.18, 0.16, 0);

  const glovePalm = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.068, 0.078),
    m.gloveFabric
  );
  glovePalm.position.set(-0.008, -0.024, 0.032);

  const fingers = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.052, 0.046),
    m.skinTone
  );
  fingers.position.set(0.014, -0.020, 0.005);

  const thumb = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.024, 0.052),
    m.skinTone
  );
  thumb.position.set(0.022, 0.010, 0.022);
  thumb.rotation.y = -0.35;

  handGroup.add(sleeve, glovePalm, fingers, thumb);
  return handGroup;
}

function createSingleShellMesh(m, scale = 1.0) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.046, 7), m.redPaint);
  hull.position.y = 0.009;
  const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.018, 7), m.goldBrass);
  brass.position.y = -0.022;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0124, 0.0124, 0.003, 7), m.goldBrass);
  rim.position.y = -0.031;
  g.add(hull, brass, rim);
  g.scale.setScalar(scale);
  return g;
}

// Gera modelo 3D low-poly PS2 detalhado e inconfundivel para cada um dos 20 itens
// Convencao de eixos: frente/cano/lamina aponta para -Z; topo para +Y; espessura lateral em X.
export function createItemMesh3D(itemId, textures) {
  const m = getSharedItemMaterials(textures);
  const group = new THREE.Group();

  switch (itemId) {
    case 'plank': {
      const board = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(0.15, 0.038, 0.62), 0.15, 0.038, 0.62, 0.85),
        m.wood
      );
      const chipEnd = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(0.09, 0.034, 0.06), 0.09, 0.034, 0.06, 0.85),
        m.darkWood
      );
      chipEnd.position.set(-0.02, 0, -0.32);
      chipEnd.rotation.y = 0.18;

      // Dois pregos tortos cravados na ponta da tabua
      for (const [nx, nz, tilt] of [
        [-0.04, -0.24, 0.18],
        [0.042, 0.23, -0.14]
      ]) {
        const nailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.003, 0.055, 5), m.steel);
        nailShaft.position.set(nx, 0.026, nz);
        nailShaft.rotation.z = tilt;
        const nailHead = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 6), m.chromeSteel);
        nailHead.position.set(nx - Math.sin(tilt) * 0.026, 0.053, nz);
        nailHead.rotation.z = tilt;
        group.add(nailShaft, nailHead);
      }
      group.add(board, chipEnd);
      break;
    }

    case 'nails': {
      // Caixa de papelao aberta com monte de pregos metalicos 3D visiveis
      const carton = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.12), m.tanRation);
      carton.position.y = -0.01;
      const innerRecess = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.10), m.darkWood);
      innerRecess.position.y = 0.021;
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.164, 0.028, 0.08), m.redPaint);
      label.position.y = -0.012;

      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.006, 0.118), m.tanRation);
      flapL.position.set(-0.095, 0.028, 0);
      flapL.rotation.z = 0.45;
      const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.006, 0.118), m.tanRation);
      flapR.position.set(0.095, 0.028, 0);
      flapR.rotation.z = -0.45;

      const nailOffsets = [
        [-0.03, 0.032, -0.02, 1.45, 0.2],
        [0.01, 0.035, 0.01, 1.52, -0.35],
        [-0.01, 0.038, 0.028, 1.40, 0.55],
        [0.028, 0.033, -0.024, 1.55, -0.15],
        [-0.025, 0.042, 0.005, 1.32, -0.6],
        [0.015, 0.044, -0.008, 1.48, 0.4]
      ];
      for (const [nx, ny, nz, rx, ry] of nailOffsets) {
        const nGrp = new THREE.Group();
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0022, 0.075, 5), m.chromeSteel);
        const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 6), m.steel);
        hd.position.y = 0.037;
        nGrp.add(sh, hd);
        nGrp.position.set(nx, ny, nz);
        nGrp.rotation.set(rx, ry, 0);
        group.add(nGrp);
      }

      group.add(carton, innerRecess, label, flapL, flapR);
      break;
    }

    case 'scrap': {
      // Chapa perfurada + engrenagem dentada + tubo de cobre + parafuso sextavado
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.016, 0.11), m.steel);
      plate.rotation.y = 0.22;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.09), m.gunMetal);
      bracket.position.set(-0.045, 0.026, -0.01);
      bracket.rotation.z = 0.25;

      const gearRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 8), m.chromeSteel);
      gearRing.position.set(0.03, 0.02, 0.015);
      const gearHole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 6), m.boreBlack);
      gearHole.position.copy(gearRing.position);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.022), m.steel);
        tooth.position.set(
          0.03 + Math.cos(ang) * 0.054,
          0.02,
          0.015 + Math.sin(ang) * 0.054
        );
        tooth.rotation.y = -ang;
        group.add(tooth);
      }

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), m.copperTip);
      pipe.rotation.set(Math.PI * 0.5, 0, 0.42);
      pipe.position.set(-0.01, 0.028, -0.025);

      group.add(plate, bracket, gearRing, gearHole, pipe);
      break;
    }

    case 'hammer': {
      // MARTELO DE CARPINTEIRO FORJADO (batente frontal em -Z, orelha dupla curva em +Z)
      // Cabo ergonomico de madeira + empunhadura emborrachada preta
      const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.19, 7), m.wood);
      upperShaft.position.y = 0.075;
      const rubberGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.17, 7), m.polymerDark);
      rubberGrip.position.y = -0.095;
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.048), m.polymerDark);
      pommel.position.y = -0.185;

      // Colar de aco na juncao do cabo
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.044), m.gunMetal);
      collar.position.y = 0.165;

      // Bloco central da cabeca forjada
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.046, 0.068), m.gunMetal);
      cheek.position.set(0, 0.195, 0);

      // Pescoço octogonal + batente circular polido na frente (-Z)
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.034, 8), m.steel);
      neck.rotation.x = Math.PI * 0.5;
      neck.position.set(0, 0.195, -0.046);

      const bellFace = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.024, 8), m.chromeSteel);
      bellFace.rotation.x = Math.PI * 0.5;
      bellFace.position.set(0, 0.195, -0.072);

      // Orelha dupla curva puxa-pregos atras (+Z)
      for (const sideX of [-0.011, 0.011]) {
        const clawMid = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.024, 0.052), m.steel);
        clawMid.position.set(sideX, 0.191, 0.052);
        clawMid.rotation.x = -0.26;

        const clawTip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.044), m.chromeSteel);
        clawTip.position.set(sideX, 0.172, 0.088);
        clawTip.rotation.x = -0.68;
        group.add(clawMid, clawTip);
      }

      group.add(upperShaft, rubberGrip, pommel, collar, cheek, neck, bellFace);
      break;
    }

    case 'crowbar': {
      // PE DE CABRA SEXTAVADO CONTINUO ESTILO PS2 / HALF-LIFE (arco gooseneck unido sem frestas + gancho em V)
      const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.50, 6), m.redPaint);
      mainShaft.position.y = -0.01;

      const wornGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0168, 0.0168, 0.15, 6), m.polymerDark);
      wornGrip.position.y = -0.08;

      const joint1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.0165, 1), m.redPaint);
      joint1.position.set(0, 0.236, -0.002);

      const curve1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.0155, 0.078, 6), m.redPaint);
      curve1.position.set(0, 0.264, -0.020);
      curve1.rotation.x = -0.56;

      const joint2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.0155, 1), m.steel);
      joint2.position.set(0, 0.292, -0.040);

      const curve2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.015, 0.074, 6), m.steel);
      curve2.position.set(0, 0.294, -0.074);
      curve2.rotation.x = -1.48;

      // Ponta achatada bipartida (arranca-pregos em V) apontando p/ frente/baixo (-Z)
      for (const sx of [-0.0095, 0.0095]) {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.009, 0.058), m.chromeSteel);
        prong.position.set(sx, 0.284, -0.122);
        prong.rotation.x = 0.38;
        prong.rotation.y = sx < 0 ? 0.09 : -0.09;
        group.add(prong);
      }

      // Talhadeira angular de aco polido na extremidade inferior
      const lowerBend = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.065, 0.016), m.steel);
      lowerBend.position.set(0, -0.278, -0.010);
      lowerBend.rotation.x = 0.26;

      const chiselEdge = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.042, 0.008), m.chromeSteel);
      chiselEdge.position.set(0, -0.314, -0.022);
      chiselEdge.rotation.x = 0.36;

      group.add(mainShaft, wornGrip, joint1, curve1, joint2, curve2, lowerBend, chiselEdge);
      break;
    }

    case 'fire_axe': {
      // MACHADO DE INCENDIO DE BOMBEIRO (lamina crescente afiada em -Z + picareta traseira em +Z)
      const shaftWood = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.46, 7), m.wood);
      shaftWood.position.y = 0.05;

      const hiVisCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.065, 7), m.whiteClean);
      hiVisCollar.position.y = 0.175;

      const lowerGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.24, 7), m.polymerDark);
      lowerGrip.position.y = -0.22;

      const fawnKnob = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.034, 0.058), m.darkWood);
      fawnKnob.position.set(0, -0.345, 0.008);
      fawnKnob.rotation.x = 0.25;

      // Bloco central vermelho esmaltado da cabeca do machado
      const eyeBlock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.095, 0.088), m.redPaint);
      eyeBlock.position.set(0, 0.245, 0);

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.022, 7), m.gunMetal);
      topCap.position.set(0, 0.30, 0);

      // Aba da lamina vermelha abrindo em leque para a frente (-Z)
      const cheekMid = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.135, 0.072), m.redPaint);
      cheekMid.position.set(0, 0.245, -0.068);

      const cheekFlareTop = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.068), m.redPaint);
      cheekFlareTop.position.set(0, 0.295, -0.082);
      cheekFlareTop.rotation.x = 0.25;

      const cheekFlareBot = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.062, 0.072), m.redPaint);
      cheekFlareBot.position.set(0, 0.190, -0.082);
      cheekFlareBot.rotation.x = -0.30;

      // Fio de corte curvo chanfrado em aco polido (visivel nas duas faces da lamina!)
      const edgeCenter = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.112, 0.038), m.chromeSteel);
      edgeCenter.position.set(0, 0.245, -0.114);

      const edgeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.036), m.chromeSteel);
      edgeUpper.position.set(0, 0.305, -0.108);
      edgeUpper.rotation.x = -0.22;

      const edgeLower = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.075, 0.036), m.chromeSteel);
      edgeLower.position.set(0, 0.180, -0.106);
      edgeLower.rotation.x = 0.26;

      // Picareta traseira de arrombamento (+Z)
      const pickBase = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.038, 0.058), m.redPaint);
      pickBase.position.set(0, 0.252, 0.062);
      pickBase.rotation.x = -0.16;

      const pickSpike = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.078, 5), m.chromeSteel);
      pickSpike.rotation.x = Math.PI * 0.5 - 0.22;
      pickSpike.position.set(0, 0.238, 0.115);

      group.add(
        shaftWood,
        hiVisCollar,
        lowerGrip,
        fawnKnob,
        eyeBlock,
        topCap,
        cheekMid,
        cheekFlareTop,
        cheekFlareBot,
        edgeCenter,
        edgeUpper,
        edgeLower,
        pickBase,
        pickSpike
      );
      break;
    }

    case 'bandage': {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.095, 10), m.whiteClean);
      const hollowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.098, 8), m.tanRation);
      const innerHole = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.10, 8), m.boreBlack);
      const sealBand = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.026, 10), m.redPaint);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.052, 0.01), m.redPaint);
      crossV.position.set(0, 0, -0.061);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.01), m.redPaint);
      crossH.position.set(0, 0, -0.061);
      const tailFlap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.088, 0.008), m.whiteClean);
      tailFlap.position.set(0.065, -0.002, -0.018);
      tailFlap.rotation.y = -0.45;
      group.add(roll, hollowCore, innerHole, sealBand, crossV, crossH, tailFlap);
      break;
    }

    case 'painkillers': {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.115, 9), m.amberBottle);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0475, 0.0475, 0.062, 9), m.whiteClean);
      label.position.y = -0.005;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0485, 0.0485, 0.014, 9), m.redPaint);
      stripe.position.y = 0.014;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.018, 9), m.amberBottle);
      neck.position.y = 0.064;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.030, 10), m.whiteClean);
      cap.position.y = 0.084;
      group.add(jar, label, stripe, neck, cap);
      break;
    }

    case 'medkit':
    case 'trauma_kit': {
      const isTrauma = itemId === 'trauma_kit';
      const bodyMat = isTrauma ? m.oliveTac : m.greenMed;
      const trimMat = isTrauma ? m.goldBrass : m.steel;

      const caseLower = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.17, 0.095), bodyMat);
      const seamBand = new THREE.Mesh(new THREE.BoxGeometry(0.266, 0.016, 0.10), m.polymerDark);

      // Alca superior moldada
      const handlePostL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.024), m.polymerDark);
      handlePostL.position.set(-0.045, 0.10, 0);
      const handlePostR = handlePostL.clone();
      handlePostR.position.x = 0.045;
      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.026), m.polymerDark);
      handleBar.position.set(0, 0.114, 0);

      // Duas travas metalicas superiores
      for (const lx of [-0.082, 0.082]) {
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.104), trimMat);
        latch.position.set(lx, 0.068, 0);
        group.add(latch);
      }

      // Escudo central branco + Cruz Vermelha em alto-relevo
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.102), m.whiteClean);
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.108), m.redPaint);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.108), m.redPaint);

      group.add(caseLower, seamBand, handlePostL, handlePostR, handleBar, badge, c1, c2);

      // Kit Cirurgico Lendario inclui cilindro de oxigenio/torniquete acoplado na lateral
      if (isTrauma) {
        const sidePouch = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), m.goldBrass);
        sidePouch.position.set(0.148, 0, 0);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.026, 0.062), m.redPaint);
        strap.position.set(0.142, 0.02, 0);
        group.add(sidePouch, strap);
      }
      break;
    }

    case 'canned_food': {
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.135, 10), m.steel);
      const rimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0635, 0.0635, 0.010, 10), m.chromeSteel);
      rimTop.position.y = 0.066;
      const rimBot = rimTop.clone();
      rimBot.position.y = -0.066;
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0615, 0.0615, 0.082, 10), m.redPaint);
      const labelStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0622, 0.0622, 0.024, 10), m.goldBrass);
      labelStripe.position.y = -0.012;
      const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.036), m.chromeSteel);
      pullTab.position.set(0, 0.073, -0.012);
      pullTab.rotation.x = 0.18;
      group.add(tin, rimTop, rimBot, label, labelStripe, pullTab);
      break;
    }

    case 'water': {
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.155, 9), m.waterBottle);
      lower.position.y = -0.025;
      const labelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0535, 0.0535, 0.048, 9), m.blueCan);
      labelBand.position.y = -0.015;
      const whiteStrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0542, 0.0542, 0.016, 9), m.whiteClean);
      whiteStrip.position.y = -0.015;
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.052, 0.048, 9), m.waterBottle);
      shoulder.position.y = 0.076;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.022, 8), m.waterBottle);
      neck.position.y = 0.11;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 8), m.blueCan);
      cap.position.y = 0.126;
      group.add(lower, labelBand, whiteStrip, shoulder, neck, cap);
      group.userData.animParts = { capMesh: cap };
      break;
    }

    case 'energy_drink': {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.155, 10), m.blueCan);
      const domeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.016, 10), m.chromeSteel);
      domeTop.position.y = 0.084;
      const domeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.012, 10), m.chromeSteel);
      domeBot.position.y = -0.082;
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.026), m.goldBrass);
      tab.position.set(0, 0.093, 0);
      // Raio dourado na frente da lata
      const bolt1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.012), m.goldBrass);
      bolt1.position.set(0.004, 0.015, -0.041);
      bolt1.rotation.z = -0.35;
      const bolt2 = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.055, 0.012), m.goldBrass);
      bolt2.position.set(-0.004, -0.022, -0.041);
      bolt2.rotation.z = -0.35;
      group.add(can, domeTop, domeBot, tab, bolt1, bolt2);
      break;
    }

    case 'mre': {
      const mainBag = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.21, 0.055), m.tanRation);
      const topSeal = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.024, 0.014), m.tanRation);
      topSeal.position.y = 0.114;
      const botSeal = topSeal.clone();
      botSeal.position.y = -0.114;
      const milPatch = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.085, 0.060), m.oliveTac);
      milPatch.position.y = 0.02;
      const subBar = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.018, 0.064), m.goldBrass);
      subBar.position.y = 0.036;
      group.add(mainBag, topSeal, botSeal, milPatch, subBar);
      break;
    }

    case 'adrenaline': {
      // Auto-injetor tatico pressurizado com camara translucida, embolo, colar vermelho e agulha
      const outerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.145, 8), m.glassTube);
      const fluidCore = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.105, 8), m.syringeFluid);
      fluidCore.position.y = -0.01;

      const fingerFlange = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.010, 0.028), m.polymerDark);
      fingerFlange.position.y = 0.072;

      const plungerGroup = new THREE.Group();
      const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 6), m.chromeSteel);
      plungerRod.position.y = 0.102;
      const thumbCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8), m.redPaint);
      thumbCap.position.y = 0.132;
      plungerGroup.add(plungerRod, thumbCap);

      const nozzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.028, 8), m.redPaint);
      nozzleCollar.position.y = -0.084;

      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0012, 0.048, 5), m.chromeSteel);
      needle.position.y = -0.120;

      group.add(outerTube, fluidCore, fingerFlange, plungerGroup, nozzleCollar, needle);
      group.userData.animParts = { plungerGroup };
      break;
    }

    case 'battery': {
      // Par de pilhas alcalinas AA em suporte com polo positivo saliente
      const holder = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.028, 0.050), m.polymerDark);
      holder.position.y = -0.022;

      for (const bx of [-0.023, 0.023]) {
        const cellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.074, 8), m.polymerDark);
        cellBody.position.set(bx, -0.012, 0);
        const copperTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.036, 8), m.goldBrass);
        copperTop.position.set(bx, 0.040, 0);
        const posNub = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.010, 6), m.chromeSteel);
        posNub.position.set(bx, 0.062, 0);
        const negPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 8), m.chromeSteel);
        negPlate.position.set(bx, -0.050, 0);
        group.add(cellBody, copperTop, posNub, negPlate);
      }
      group.add(holder);
      break;
    }

    case 'heavy_battery': {
      // Bateria industrial 6V de lanterna pesada com terminais de mola duplos
      const casing = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.078), m.polymerDark);
      casing.position.y = -0.01;
      const topHeader = new THREE.Mesh(new THREE.BoxGeometry(0.119, 0.032, 0.082), m.goldBrass);
      topHeader.position.y = 0.048;
      const warnLabel = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.052, 0.082), m.blueCan);
      warnLabel.position.y = -0.018;

      for (const tx of [-0.032, 0.032]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.026, 7), m.chromeSteel);
        post.position.set(tx, 0.076, 0);
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.003, 5, 8), m.copperTip);
        coil.rotation.x = Math.PI * 0.5;
        coil.position.set(tx, 0.082, 0);
        group.add(post, coil);
      }
      group.add(casing, topHeader, warnLabel);
      break;
    }

    case 'ammo_9mm': {
      // Caixa azul/dourada semiaberta exibindo bandeja com 6 municoes 9mm de latao + projetil de cobre
      const boxMain = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.088), m.blueCan);
      boxMain.position.set(-0.018, 0, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.018, 0.091), m.goldBrass);
      stripe.position.set(-0.018, 0.014, 0);

      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.080), m.polymerDark);
      tray.position.set(0.042, -0.012, 0);

      for (const cx of [0.026, 0.054]) {
        for (const cz of [-0.024, 0, 0.024]) {
          const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.034, 6), m.goldBrass);
          casing.position.set(cx, 0.012, cz);
          const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.0072, 0.018, 6), m.copperTip);
          bullet.position.set(cx, 0.038, cz);
          group.add(casing, bullet);
        }
      }
      group.add(boxMain, stripe, tray);
      break;
    }

    case 'ammo_shells': {
      // Caixa vermelha de calibre 12 + 3 cartuchos vermelhos/latao visiveis ao lado
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.095), m.redPaint);
      box.position.set(-0.022, 0, 0);
      const brassBand = new THREE.Mesh(new THREE.BoxGeometry(0.129, 0.022, 0.098), m.goldBrass);
      brassBand.position.set(-0.022, -0.020, 0);
      const whiteLbl = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.10), m.whiteClean);
      whiteLbl.position.set(-0.022, 0.014, 0);

      // 2 cartuchos em pe + 1 cartucho deitado na frente
      const s1 = createSingleShellMesh(m, 1.15);
      s1.position.set(0.058, -0.005, -0.022);
      const s2 = createSingleShellMesh(m, 1.15);
      s2.position.set(0.058, -0.005, 0.018);
      const s3 = createSingleShellMesh(m, 1.15);
      s3.rotation.z = Math.PI * 0.5;
      s3.position.set(0.025, -0.030, 0.062);

      group.add(box, brassBand, whiteLbl, s1, s2, s3);
      break;
    }

    case 'pistol_9mm': {
      // PISTOLA TATICA 9MM SEMIAUTOMATICA (apontando para -Z)
      // Armacao inferior de polimero/aco com trilho tatico sob o cano
      const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.195), m.polymerDark);
      lowerFrame.position.set(0, 0.016, -0.028);

      const tacRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.010, 0.078), m.gunMetal);
      tacRail.position.set(0, 0.002, -0.082);

      // Ferrolho superior movel (slideGroup recua fisicamente a cada disparo e na recarga!)
      const slideGroup = new THREE.Group();
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 0.215), m.gunMetal);
      slide.position.set(0, 0.044, -0.025);

      const slideTopBevel = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.212), m.steel);
      slideTopBevel.position.set(0, 0.063, -0.025);

      const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, 0.012), m.polymerDark);
      frontSight.position.set(0, 0.070, -0.120);
      const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.004), m.tritiumSight);
      frontDot.position.set(0, 0.071, -0.114);
      slideGroup.add(slide, slideTopBevel, frontSight, frontDot);

      for (const rx of [-0.009, 0.009]) {
        const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, 0.012), m.polymerDark);
        rearPost.position.set(rx, 0.070, 0.068);
        const rearDot = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.0038, 0.003), m.tritiumSight);
        rearDot.position.set(rx, 0.071, 0.074);
        slideGroup.add(rearPost, rearDot);
      }

      // Janela de ejecao cromada fixa sobre a camara (revelada quando o ferrolho recua!)
      const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.016, 0.046), m.chromeSteel);
      ejectionPort.position.set(0.001, 0.048, -0.012);

      // Cano saliente + furo escuro da alma do cano
      const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.032, 8), m.steel);
      barrelTip.rotation.x = Math.PI * 0.5;
      barrelTip.position.set(0, 0.042, -0.142);

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 8), m.boreBlack);
      bore.rotation.x = Math.PI * 0.5;
      bore.position.set(0, 0.042, -0.157);

      // Cao traseiro (hammer spur)
      const hammerSpur = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.016), m.chromeSteel);
      hammerSpur.position.set(0, 0.048, 0.088);
      hammerSpur.rotation.x = -0.45;

      // Guarda-mato completo + gatilho curvo
      const tgBottom = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.007, 0.052), m.polymerDark);
      tgBottom.position.set(0, -0.020, -0.012);
      const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.008), m.polymerDark);
      tgFront.position.set(0, -0.004, -0.036);
      const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.022, 0.008), m.chromeSteel);
      trigger.position.set(0, -0.002, -0.006);
      trigger.rotation.x = 0.32;

      // Empunhadura angulada com talas de nogueira escura
      const gripCore = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.118, 0.052), m.polymerDark);
      gripCore.position.set(0, -0.038, 0.044);
      gripCore.rotation.x = 0.24;

      const gripPanels = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.092, 0.042), m.walnutGrip);
      gripPanels.position.set(0, -0.040, 0.045);
      gripPanels.rotation.x = 0.24;

      // Carregador removivel (magGroup desce e sobe durante a recarga!)
      const magGroup = new THREE.Group();
      const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.105, 0.040), m.steel);
      magBody.position.set(0, -0.045, 0.046);
      magBody.rotation.x = 0.24;
      const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.060), m.gunMetal);
      magBase.position.set(0, -0.098, 0.058);
      magBase.rotation.x = 0.24;
      magGroup.add(magBody, magBase);

      group.add(
        lowerFrame,
        tacRail,
        slideGroup,
        ejectionPort,
        barrelTip,
        bore,
        hammerSpur,
        tgBottom,
        tgFront,
        trigger,
        gripCore,
        gripPanels,
        magGroup
      );
      group.userData.animParts = { slideGroup, magGroup, trigger };
      break;
    }

    case 'shotgun_12g': {
      // ESPINGARDA PUMP CALIBRE 12 (apontando para -Z, coronha em +Z)
      // Receptor central de aco usinado + janela de ejecao cromada
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.068, 0.22), m.gunMetal);
      receiver.position.set(0, 0.025, 0.02);

      const receiverTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.215), m.steel);
      receiverTop.position.set(0, 0.062, 0.02);

      const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.072), m.chromeSteel);
      boltCarrier.position.set(0.001, 0.032, 0.005);

      // Porta-cartuchos tatico na lateral esquerda com 3 cartuchos Cal.12 vermelhos/latao!
      const shellSaddle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.042, 0.11), m.polymerDark);
      shellSaddle.position.set(-0.026, 0.026, 0.035);
      for (let si = 0; si < 3; si++) {
        const sh = createSingleShellMesh(m, 0.78);
        sh.position.set(-0.033, 0.026, 0.002 + si * 0.032);
        group.add(sh);
      }

      // Cano longo superior + alma escura + massa de mira dourada na ponta
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.015, 0.54, 8), m.gunMetal);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.046, -0.35);

      const muzzleBore = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.008, 8), m.boreBlack);
      muzzleBore.rotation.x = Math.PI * 0.5;
      muzzleBore.position.set(0, 0.046, -0.62);

      const beadSight = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), m.goldBrass);
      beadSight.position.set(0, 0.062, -0.605);

      const rearGhostRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 5, 8), m.polymerDark);
      rearGhostRing.position.set(0, 0.075, 0.095);

      // Tubo carregador inferior paralelo + tampa recartilhada + bracadeira dupla
      const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.46, 8), m.steel);
      magTube.rotation.x = Math.PI * 0.5;
      magTube.position.set(0, 0.015, -0.31);

      const magCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 8), m.polymerDark);
      magCap.rotation.x = Math.PI * 0.5;
      magCap.position.set(0, 0.015, -0.55);

      const barrelClamp = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.024), m.polymerDark);
      barrelClamp.position.set(0, 0.030, -0.49);

      // Guarda-mao pump movel (pumpGroup desliza para tras e para frente no ciclo pump-action!)
      const pumpGroup = new THREE.Group();
      const pumpWood = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.025, 0.19, 8), m.darkWood);
      pumpWood.rotation.x = Math.PI * 0.5;
      pumpWood.position.set(0, 0.012, -0.26);
      pumpGroup.add(pumpWood);
      for (let ri = 0; ri < 4; ri++) {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0262, 0.0262, 0.012, 8), m.walnutGrip);
        rib.rotation.x = Math.PI * 0.5;
        rib.position.set(0, 0.012, -0.195 - ri * 0.042);
        pumpGroup.add(rib);
      }

      // Guarda-mato + gatilho
      const tg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.054), m.polymerDark);
      tg.position.set(0, -0.020, 0.068);
      const trig = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.020, 0.008), m.chromeSteel);
      trig.position.set(0, -0.016, 0.072);
      trig.rotation.x = 0.28;

      // Pescoco da coronha + coronha completa de madeira macica + soleira de borracha
      const stockWrist = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.052, 0.11), m.darkWood);
      stockWrist.position.set(0, -0.004, 0.165);
      stockWrist.rotation.x = 0.24;

      const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.098, 0.22), m.darkWood);
      stockBody.position.set(0, -0.034, 0.305);
      stockBody.rotation.x = 0.08;

      const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.106, 0.022), m.polymerDark);
      buttPad.position.set(0, -0.042, 0.422);
      buttPad.rotation.x = 0.08;

      group.add(
        receiver,
        receiverTop,
        boltCarrier,
        shellSaddle,
        barrel,
        muzzleBore,
        beadSight,
        rearGhostRing,
        magTube,
        magCap,
        barrelClamp,
        pumpGroup,
        tg,
        trig,
        stockWrist,
        stockBody,
        buttPad
      );
      group.userData.animParts = { pumpGroup, slideGroup: boltCarrier };
      break;
    }

    case 'combat_knife': {
      // FACA TATICA BOWIE MILITAR (lamina clip-point em -Z/cima, guarda de latao, cabo anatomico)
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.018, 7), m.gunMetal);
      pommel.position.y = -0.135;

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.115, 7), m.polymerDark);
      handle.position.y = -0.070;
      for (let g = 0; g < 3; g++) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.008, 7), m.oliveTac);
        ring.position.y = -0.10 + g * 0.030;
        group.add(ring);
      }

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.012, 0.068), m.goldBrass);
      guard.position.set(0, -0.008, -0.004);

      const bladeBack = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.175, 0.022), m.gunMetal);
      bladeBack.position.set(0, 0.086, 0.006);

      const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.165, 0.020), m.chromeSteel);
      bladeEdge.position.set(0, 0.082, -0.012);

      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.055, 4), m.chromeSteel);
      bladeTip.rotation.y = Math.PI * 0.25;
      bladeTip.position.set(0, 0.192, -0.004);

      group.add(pommel, handle, guard, bladeBack, bladeEdge, bladeTip);
      break;
    }

    case 'ammo_rifle': {
      // Caixa verde-oliva/latao com 5 cartuchos longos .308 Winchester
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.078, 0.085), m.oliveTac);
      box.position.set(-0.022, -0.005, 0);
      const brassBand = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.020, 0.088), m.goldBrass);
      brassBand.position.set(-0.022, 0.015, 0);

      for (let i = 0; i < 4; i++) {
        const cz = -0.027 + i * 0.018;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.007, 0.048, 6), m.goldBrass);
        body.position.set(0.056, 0.006, cz);
        const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.024, 6), m.copperTip);
        bullet.position.set(0.056, 0.040, cz);
        group.add(body, bullet);
      }
      group.add(box, brassBand);
      break;
    }

    case 'smg_9mm': {
      // SUBMETRALHADORA TATICA 9MM (compacta com carregador curvo estendido e coronha rebatida)
      const upperRec = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.052, 0.29), m.gunMetal);
      upperRec.position.set(0, 0.042, -0.04);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.010, 0.22), m.polymerDark);
      topRail.position.set(0, 0.072, -0.02);

      const rearAperture = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0028, 5, 8), m.polymerDark);
      rearAperture.position.set(0, 0.084, 0.075);
      const frontHood = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0028, 5, 8), m.polymerDark);
      frontHood.position.set(0, 0.082, -0.165);
      const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.010, 0.004), m.tritiumSight);
      frontPost.position.set(0, 0.081, -0.165);

      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), m.polymerDark);
      shroud.rotation.x = Math.PI * 0.5;
      shroud.position.set(0, 0.036, -0.23);

      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.055, 8), m.steel);
      muzzle.rotation.x = Math.PI * 0.5;
      muzzle.position.set(0, 0.038, -0.315);

      const chargingSlide = new THREE.Group();
      const boltKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.030, 6), m.chromeSteel);
      boltKnob.rotation.z = Math.PI * 0.5;
      boltKnob.position.set(-0.026, 0.055, -0.14);
      const ejPort = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.048), m.chromeSteel);
      ejPort.position.set(0.001, 0.044, -0.025);
      chargingSlide.add(boltKnob, ejPort);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.108, 0.048), m.polymerDark);
      grip.position.set(0, -0.032, 0.058);
      grip.rotation.x = 0.22;

      const magGroup = new THREE.Group();
      const magUpper = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.034), m.steel);
      magUpper.position.set(0, -0.035, -0.075);
      magUpper.rotation.x = -0.12;
      const magLower = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.034), m.gunMetal);
      magLower.position.set(0, -0.118, -0.092);
      magLower.rotation.x = -0.26;
      magGroup.add(magUpper, magLower);

      // Coronha tatica vazada traseira
      const stockStrutTop = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), m.steel);
      stockStrutTop.rotation.x = Math.PI * 0.5;
      stockStrutTop.position.set(0, 0.045, 0.185);
      const stockButt = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.092, 0.020), m.polymerDark);
      stockButt.position.set(0, 0.015, 0.27);

      group.add(
        upperRec,
        topRail,
        rearAperture,
        frontHood,
        frontPost,
        shroud,
        muzzle,
        chargingSlide,
        grip,
        magGroup,
        stockStrutTop,
        stockButt
      );
      group.userData.animParts = { slideGroup: chargingSlide, magGroup };
      break;
    }

    case 'hunting_rifle': {
      // RIFLE DE CACA .308 DE FERROLHO COM LUNETA TATICA (cano longo, madeira nobre, luneta)
      const stockForend = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.44), m.darkWood);
      stockForend.position.set(0, 0.012, -0.16);

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.046, 0.18), m.gunMetal);
      receiver.position.set(0, 0.038, 0.04);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0135, 0.64, 8), m.gunMetal);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.042, -0.36);

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8), m.boreBlack);
      bore.rotation.x = Math.PI * 0.5;
      bore.position.set(0, 0.042, -0.68);

      // Ferrolho giratorio cromado (boltGroup)
      const boltGroup = new THREE.Group();
      const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 7), m.chromeSteel);
      boltBody.rotation.x = Math.PI * 0.5;
      boltBody.position.set(0.002, 0.042, 0.045);
      const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.042, 6), m.chromeSteel);
      boltHandle.rotation.z = -1.2;
      boltHandle.position.set(0.024, 0.034, 0.075);
      const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), m.polymerDark);
      boltKnob.position.set(0.042, 0.026, 0.075);
      boltGroup.add(boltBody, boltHandle, boltKnob);

      // Luneta optica montada sobre 2 aneis
      for (const rz of [-0.01, 0.08]) {
        const ring = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.014), m.polymerDark);
        ring.position.set(0, 0.070, rz);
        group.add(ring);
      }
      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.22, 8), m.polymerDark);
      scopeTube.rotation.x = Math.PI * 0.5;
      scopeTube.position.set(0, 0.086, 0.035);
      const scopeBellF = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.013, 0.055, 8), m.polymerDark);
      scopeBellF.rotation.x = Math.PI * 0.5;
      scopeBellF.position.set(0, 0.086, -0.095);
      const scopeBellR = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.045, 8), m.polymerDark);
      scopeBellR.rotation.x = Math.PI * 0.5;
      scopeBellR.position.set(0, 0.086, 0.16);
      const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.005, 8), m.waterBottle);
      lensGlass.rotation.x = Math.PI * 0.5;
      lensGlass.position.set(0, 0.086, 0.182);

      // Coronha classica de madeira nobre
      const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.052, 0.12), m.darkWood);
      wrist.position.set(0, -0.002, 0.165);
      wrist.rotation.x = 0.22;
      const buttStock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.102, 0.24), m.darkWood);
      buttStock.position.set(0, -0.032, 0.32);
      buttStock.rotation.x = 0.06;
      const recoilPad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.108, 0.022), m.polymerDark);
      recoilPad.position.set(0, -0.040, 0.445);

      group.add(
        stockForend,
        receiver,
        barrel,
        bore,
        boltGroup,
        scopeTube,
        scopeBellF,
        scopeBellR,
        lensGlass,
        wrist,
        buttStock,
        recoilPad
      );
      group.userData.animParts = { slideGroup: boltGroup };
      break;
    }

    case 'bear_trap': {
      // ARMADILHA DE URSO DE ACO COM MANDIBULAS SERRILHADAS ARTICULADAS!
      const baseBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.016, 0.06), m.gunMetal);
      baseBar.position.y = 0.008;
      const crossPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 10), m.goldBrass);
      crossPlate.position.y = 0.020;

      const leftJaw = new THREE.Group();
      const rightJaw = new THREE.Group();

      for (const [jawGrp, sign] of [
        [leftJaw, -1],
        [rightJaw, 1]
      ]) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 5, 10, Math.PI), m.steel);
        arc.rotation.x = Math.PI * 0.5;
        arc.rotation.z = sign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        jawGrp.add(arc);

        for (let t = -2; t <= 2; t++) {
          const ang = (t / 2.6) * (Math.PI * 0.42);
          const tx = Math.cos(ang) * 0.148 * sign;
          const tz = Math.sin(ang) * 0.148;
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 4), m.chromeSteel);
          tooth.position.set(tx, 0.024, tz);
          jawGrp.add(tooth);
        }
        jawGrp.position.y = 0.022;
        group.add(jawGrp);
      }

      group.add(baseBar, crossPlate);
      group.userData.animParts = { leftJaw, rightJaw, crossPlate };
      break;
    }

    case 'spike_trap': {
      // GRADE DE ESTACAS AFIADAS DE MADEIRA E FERRO (Chevaux-de-frise / Caltrops)
      const beam1 = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(0.56, 0.05, 0.10), 0.56, 0.05, 0.10, 0.9),
        m.darkWood
      );
      beam1.position.y = 0.025;
      beam1.rotation.y = 0.35;

      const beam2 = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(0.56, 0.05, 0.10), 0.56, 0.05, 0.10, 0.9),
        m.darkWood
      );
      beam2.position.y = 0.025;
      beam2.rotation.y = -0.35;

      const spikeCoords = [
        [-0.16, 0.0, -0.08, 0.28, -0.22],
        [0.0, 0.0, -0.12, 0.32, 0.0],
        [0.16, 0.0, -0.08, 0.28, 0.22],
        [-0.14, 0.0, 0.10, -0.28, -0.20],
        [0.0, 0.0, 0.13, -0.32, 0.0],
        [0.14, 0.0, 0.10, -0.28, 0.20]
      ];
      for (const [sx, _sy, sz, rx, rz] of spikeCoords) {
        const stake = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.28, 5), m.wood);
        stake.position.set(sx, 0.14, sz);
        stake.rotation.set(rx, 0, rz);
        const ironTip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.08, 5), m.redPaint);
        ironTip.position.set(sx - Math.sin(rz) * 0.09, 0.24, sz + Math.sin(rx) * 0.09);
        ironTip.rotation.set(rx, 0, rz);
        group.add(stake, ironTip);
      }

      group.add(beam1, beam2);
      break;
    }

    case 'nail_bat': {
      // TACO DE BEISEBOL COM PREGOS ATRAVESSADOS
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.018, 8), m.darkWood);
      knob.position.y = -0.28;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.015, 0.18, 8), m.polymerDark);
      grip.position.y = -0.18;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.017, 0.42, 8), m.wood);
      barrel.position.y = 0.11;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6).scale(1, 0.45, 1), m.wood);
      cap.position.y = 0.32;
      group.add(knob, grip, barrel, cap);

      for (const [ny, angY, tilt] of [
        [0.14, 0.2, 1.45],
        [0.19, 1.8, -1.35],
        [0.23, 3.1, 1.52],
        [0.27, 4.5, -1.42],
        [0.16, 5.2, 1.38]
      ]) {
        const nail = new THREE.Group();
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0018, 0.095, 5), m.chromeSteel);
        const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 6), m.steel);
        hd.position.y = 0.047;
        nail.add(sh, hd);
        nail.position.y = ny;
        nail.rotation.set(0, angY, tilt);
        group.add(nail);
      }
      break;
    }

    case 'machete': {
      // FACAO PESADO DE MATO (lamina larga chanfrada em -Z)
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.135, 0.036), m.darkWood);
      grip.position.set(0, -0.16, 0.006);
      grip.rotation.x = 0.12;
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.046), m.goldBrass);
      bolster.position.set(0, -0.088, 0.002);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.36, 0.034), m.gunMetal);
      spine.position.set(0, 0.10, 0.010);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.35, 0.028), m.chromeSteel);
      edge.position.set(0, 0.10, -0.016);
      const bellyTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 4), m.chromeSteel);
      bellyTip.rotation.y = Math.PI * 0.25;
      bellyTip.position.set(0, 0.315, -0.004);
      group.add(grip, bolster, spine, edge, bellyTip);
      break;
    }

    case 'molotov': {
      // GARRAFA AMBAR INCENDIARIA COM PANO ENCHARCADO E CHAMA VIVA
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.145, 9), m.amberBottle);
      body.position.y = -0.025;
      const fuelInside = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.040, 0.095, 8), m.syringeFluid);
      fuelInside.position.y = -0.042;
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.044, 0.046, 9), m.amberBottle);
      shoulder.position.y = 0.070;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.048, 8), m.amberBottle);
      neck.position.y = 0.114;
      const rag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.024), m.whiteClean);
      rag.position.set(0.012, 0.145, -0.008);
      rag.rotation.z = -0.45;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.018, 0.048, 5),
        new THREE.MeshBasicMaterial({ color: 0xff9a2e })
      );
      flame.position.set(0.022, 0.178, -0.010);
      group.add(body, fuelInside, shoulder, neck, rag, flame);
      break;
    }

    case 'frag_grenade': {
      // GRANADA MILITAR M67 VERDE-OLIVA COM ALAVANCA E ARGOLA DO PINO
      const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 1), m.oliveTac);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.012, 10), m.goldBrass);
      const fuseNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.028, 8), m.steel);
      fuseNeck.position.y = 0.058;
      const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.078, 0.022), m.gunMetal);
      spoon.position.set(0.032, 0.028, 0);
      spoon.rotation.z = 0.24;
      const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.003, 5, 10), m.chromeSteel);
      pinRing.position.set(-0.026, 0.064, 0);
      group.add(shell, band, fuseNeck, spoon, pinRing);
      break;
    }

    case 'fuel_can': {
      // GALAO DE GASOLINA VERMELHO JERRYCAN
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.25, 0.22), m.redPaint);
      const crossX1 = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.018, 0.15), m.polymerDark);
      crossX1.rotation.x = 0.65;
      const crossX2 = crossX1.clone();
      crossX2.rotation.x = -0.65;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.14), m.redPaint);
      handle.position.set(0, 0.145, 0.02);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.065, 8), m.goldBrass);
      spout.position.set(0, 0.148, -0.075);
      spout.rotation.x = -0.45;
      group.add(body, crossX1, crossX2, handle, spout);
      break;
    }

    case 'barbed_wire': {
      // ROLO TRIPLO DE ARAME FARPADO DE ACO COM FARPAS PONTIAGUDAS
      for (const [oz, rotX] of [[-0.028, 0.16], [0, -0.10], [0.028, 0.22]]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 6, 14), m.steel);
        ring.position.z = oz;
        ring.rotation.x = rotX;
        group.add(ring);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const barb = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), m.chromeSteel);
        barb.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, (i % 2 === 0 ? -1 : 1) * 0.014);
        group.add(barb);
      }
      break;
    }

    default: {
      const fallback = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), m.wood);
      group.add(fallback);
    }
  }

  return group;
}

// Gera icones pixel-art 32x32 procedurais refinados para o HUD da Hotbar e Mochila
export function generateItemIcons() {
  const icons = {};
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  for (const id of Object.keys(ITEMS)) {
    ctx.clearRect(0, 0, 32, 32);

    switch (id) {
      case 'plank':
        px(3, 12, 26, 8, '#b88d5e');
        px(3, 12, 26, 2, '#d4ab7c');
        px(3, 18, 26, 2, '#7d5a36');
        px(7, 15, 18, 1, '#8f6942');
        px(6, 9, 2, 4, '#c5cfd6');
        px(5, 8, 4, 1, '#e0e7ec');
        px(24, 10, 2, 3, '#c5cfd6');
        break;
      case 'nails':
        px(5, 13, 22, 13, '#948060');
        px(5, 13, 22, 3, '#baa582');
        px(5, 18, 22, 4, '#b8392f');
        px(8, 6, 2, 7, '#cad4da');
        px(7, 5, 4, 2, '#e4ecef');
        px(14, 5, 2, 8, '#cad4da');
        px(13, 4, 4, 2, '#e4ecef');
        px(20, 7, 2, 6, '#cad4da');
        px(19, 6, 4, 2, '#e4ecef');
        break;
      case 'scrap':
        px(5, 17, 19, 6, '#7b858c');
        px(12, 8, 12, 12, '#a7b2b9');
        px(16, 12, 4, 4, '#24282b');
        px(8, 11, 10, 3, '#c87542');
        break;
      case 'hammer':
        px(14, 10, 4, 11, '#b58656');
        px(13, 20, 6, 9, '#282c30');
        px(6, 6, 5, 6, '#dce4ea');
        px(11, 7, 8, 4, '#5a6269');
        px(19, 7, 5, 3, '#adb7be');
        px(22, 9, 4, 4, '#dce4ea');
        break;
      case 'crowbar':
        px(13, 8, 4, 19, '#c4372e');
        px(13, 14, 4, 6, '#464d53');
        px(13, 4, 8, 4, '#c4372e');
        px(19, 5, 5, 4, '#ced7dd');
        px(22, 8, 4, 3, '#e4edf2');
        px(11, 26, 6, 3, '#dce5eb');
        break;
      case 'fire_axe':
        px(11, 6, 4, 14, '#b58758');
        px(11, 8, 4, 3, '#eceae2');
        px(10, 20, 5, 9, '#262a2e');
        px(15, 6, 8, 9, '#c6362d');
        px(22, 4, 4, 13, '#dde6ec');
        px(6, 8, 5, 3, '#c6362d');
        px(4, 9, 3, 2, '#dde6ec');
        break;
      case 'bandage':
        px(8, 8, 16, 16, '#ebe9e0');
        px(8, 14, 16, 4, '#c2362d');
        px(14, 10, 4, 12, '#c2362d');
        px(24, 13, 4, 8, '#dad7cc');
        break;
      case 'painkillers':
        px(9, 10, 14, 16, '#cc7724');
        px(9, 14, 14, 7, '#eceae2');
        px(9, 15, 14, 2, '#c2362d');
        px(8, 5, 16, 5, '#f2f0e8');
        break;
      case 'medkit':
      case 'trauma_kit':
        px(4, 9, 24, 17, id === 'trauma_kit' ? '#4d5a3f' : '#337648');
        px(11, 5, 10, 4, '#2c3033');
        px(7, 8, 3, 3, id === 'trauma_kit' ? '#dfb144' : '#b8c2c8');
        px(22, 8, 3, 3, id === 'trauma_kit' ? '#dfb144' : '#b8c2c8');
        px(10, 12, 12, 11, '#f2f0e8');
        px(14, 13, 4, 9, '#c4362d');
        px(11, 16, 10, 3, '#c4362d');
        break;
      case 'canned_food':
        px(8, 6, 16, 20, '#9ea8ae');
        px(7, 6, 18, 2, '#dce4ea');
        px(7, 24, 18, 2, '#dce4ea');
        px(8, 10, 16, 11, '#bf392f');
        px(11, 14, 10, 4, '#e3ba54');
        break;
      case 'water':
        px(10, 10, 12, 17, '#72bce0');
        px(10, 15, 12, 5, '#2d62a3');
        px(12, 4, 8, 4, '#265694');
        px(11, 8, 10, 3, '#9ad5f0');
        px(12, 11, 2, 14, '#bce8fa');
        break;
      case 'energy_drink':
        px(10, 6, 12, 20, '#2e62a6');
        px(10, 6, 12, 2, '#dce4ea');
        px(10, 24, 12, 2, '#dce4ea');
        px(15, 10, 4, 6, '#f4cf49');
        px(13, 15, 4, 6, '#f4cf49');
        break;
      case 'mre':
        px(7, 4, 18, 24, '#a18a64');
        px(6, 4, 20, 2, '#bfa77e');
        px(9, 9, 14, 9, '#4b573e');
        px(11, 11, 10, 2, '#dfb144');
        break;
      case 'adrenaline':
        px(12, 8, 8, 14, '#cde7f0');
        px(14, 10, 4, 10, '#f5b938');
        px(11, 4, 10, 3, '#c4362d');
        px(15, 6, 2, 3, '#ced7dd');
        px(13, 22, 6, 3, '#c4362d');
        px(15, 25, 2, 5, '#e2ebf0');
        break;
      case 'battery':
        px(7, 9, 7, 17, '#282c30');
        px(7, 9, 7, 6, '#dfb144');
        px(9, 7, 3, 2, '#dce4ea');
        px(18, 9, 7, 17, '#282c30');
        px(18, 9, 7, 6, '#dfb144');
        px(20, 7, 3, 2, '#dce4ea');
        break;
      case 'heavy_battery':
        px(7, 10, 18, 17, '#282c30');
        px(7, 10, 18, 5, '#dfb144');
        px(9, 17, 14, 6, '#2f63a6');
        px(10, 6, 4, 4, '#dce4ea');
        px(18, 6, 4, 4, '#dce4ea');
        break;
      case 'ammo_9mm':
        px(4, 13, 15, 13, '#2f63a6');
        px(4, 15, 15, 3, '#dfb144');
        px(19, 16, 9, 10, '#282c30');
        px(20, 10, 3, 7, '#dfb144');
        px(20, 7, 3, 3, '#c87441');
        px(24, 10, 3, 7, '#dfb144');
        px(24, 7, 3, 3, '#c87441');
        break;
      case 'ammo_shells':
        px(4, 12, 15, 14, '#c2362d');
        px(4, 20, 15, 4, '#dfb144');
        px(6, 15, 11, 3, '#f0eee6');
        px(20, 10, 4, 11, '#c2362d');
        px(20, 21, 4, 5, '#dfb144');
        px(25, 10, 4, 11, '#c2362d');
        px(25, 21, 4, 5, '#dfb144');
        break;
      case 'pistol_9mm':
        // Silhueta clara de pistola semiautomatica com mira, janela cromada, guarda-mato e punho de nogueira
        px(4, 9, 22, 6, '#3e444a');
        px(4, 9, 22, 2, '#8b959c');
        px(14, 10, 5, 3, '#dce4ea');
        px(5, 7, 2, 2, '#69ff7a');
        px(23, 7, 2, 2, '#69ff7a');
        px(2, 11, 3, 3, '#8b959c');
        px(13, 15, 6, 4, '#25292c');
        px(19, 15, 7, 12, '#5e3d26');
        px(18, 26, 8, 2, '#3e444a');
        break;
      case 'shotgun_12g':
        // Silhueta clara de espingarda pump calibre 12 com cano duplo/tubo, pump raiado e coronha
        px(2, 11, 20, 2, '#3e444a');
        px(4, 13, 16, 2, '#9aa4ab');
        px(15, 10, 8, 5, '#464d53');
        px(17, 11, 4, 2, '#dce4ea');
        px(7, 15, 9, 3, '#754e32');
        px(22, 13, 3, 4, '#6b472d');
        px(24, 14, 7, 8, '#6b472d');
        px(30, 14, 2, 8, '#23272a');
        break;
      case 'combat_knife':
        px(14, 4, 4, 14, '#dde6ec');
        px(16, 5, 2, 13, '#545c63');
        px(11, 18, 10, 2, '#dfb144');
        px(14, 20, 4, 8, '#282c30');
        px(13, 28, 6, 2, '#69727a');
        break;
      case 'ammo_rifle':
        px(4, 14, 14, 12, '#4b573e');
        px(4, 16, 14, 3, '#dfb144');
        px(20, 9, 3, 12, '#dfb144');
        px(20, 5, 3, 4, '#c87441');
        px(25, 9, 3, 12, '#dfb144');
        px(25, 5, 3, 4, '#c87441');
        break;
      case 'smg_9mm':
        px(3, 11, 20, 5, '#3e444a');
        px(1, 12, 3, 2, '#a2acb2');
        px(10, 16, 3, 11, '#586068');
        px(9, 23, 3, 5, '#3e444a');
        px(18, 16, 4, 9, '#23272a');
        px(23, 11, 7, 2, '#9aa4ab');
        px(28, 11, 2, 7, '#23272a');
        break;
      case 'hunting_rifle':
        px(1, 13, 22, 2, '#3e444a');
        px(6, 15, 16, 3, '#6b472d');
        px(12, 8, 10, 3, '#23272a');
        px(11, 7, 2, 5, '#23272a');
        px(21, 7, 2, 5, '#23272a');
        px(22, 14, 8, 7, '#6b472d');
        px(29, 14, 2, 7, '#23272a');
        break;
      case 'bear_trap':
        px(5, 13, 22, 10, '#6c767e');
        px(8, 15, 16, 6, '#1a1e20');
        px(13, 15, 6, 6, '#dfb144');
        px(7, 10, 2, 4, '#e4edf2');
        px(12, 9, 2, 4, '#e4edf2');
        px(18, 9, 2, 4, '#e4edf2');
        px(23, 10, 2, 4, '#e4edf2');
        break;
      case 'spike_trap':
        px(4, 22, 24, 5, '#6b472d');
        px(7, 10, 3, 13, '#b88d5e');
        px(7, 7, 3, 3, '#c2362d');
        px(14, 8, 4, 15, '#b88d5e');
        px(14, 5, 4, 3, '#c2362d');
        px(22, 10, 3, 13, '#b88d5e');
        px(22, 7, 3, 3, '#c2362d');
        break;
      case 'nail_bat':
        px(13, 4, 6, 17, '#c29664');
        px(14, 21, 4, 8, '#282c30');
        px(13, 28, 6, 2, '#7d5a36');
        px(9, 7, 14, 2, '#dce4ea');
        px(10, 12, 12, 2, '#cad4da');
        break;
      case 'machete':
        px(13, 3, 6, 19, '#dde6ec');
        px(16, 4, 3, 18, '#5a6269');
        px(12, 22, 8, 2, '#dfb144');
        px(13, 24, 5, 7, '#5e3d26');
        break;
      case 'molotov':
        px(10, 12, 12, 16, '#c97626');
        px(12, 16, 8, 10, '#f5b938');
        px(13, 8, 6, 4, '#c97626');
        px(14, 5, 5, 4, '#eceae2');
        px(17, 2, 4, 4, '#ff8e26');
        break;
      case 'frag_grenade':
        px(9, 9, 14, 18, '#4b573e');
        px(9, 17, 14, 2, '#dfb144');
        px(13, 5, 6, 4, '#8b959c');
        px(19, 7, 3, 12, '#3b4046');
        px(8, 5, 4, 4, '#dce4ea');
        break;
      case 'fuel_can':
        px(7, 8, 18, 20, '#c2362d');
        px(11, 5, 10, 3, '#c2362d');
        px(7, 9, 4, 4, '#dfb144');
        px(11, 13, 10, 10, '#87221c');
        break;
      case 'barbed_wire':
        px(6, 7, 20, 18, '#5a636b');
        px(9, 10, 14, 12, '#1d2226');
        px(5, 11, 3, 3, '#e2ebf0');
        px(24, 11, 3, 3, '#e2ebf0');
        px(14, 5, 4, 3, '#e2ebf0');
        px(14, 24, 4, 3, '#e2ebf0');
        break;
      default:
        px(8, 8, 16, 16, '#999');
    }

    icons[id] = c.toDataURL('image/png');
  }
  return icons;
}
