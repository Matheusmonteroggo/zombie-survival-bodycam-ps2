import { CONFIG } from './config.js';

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
    descPt: 'Chame uma Queda de Suprimentos pelo Rádio Militar.',
    descEn: 'Call in a Supply Drop using the Military Radio.'
  },
  {
    id: 'historian',
    namePt: 'Arquivista da Mata',
    nameEn: 'Woods Archivist',
    descPt: 'Encontre todos os 5 registros de sobreviventes.',
    descEn: 'Recover all 5 survivor lore records.'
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
    id: 'nightmare_dawn',
    namePt: 'Lenda do Pesadelo',
    nameEn: 'Nightmare Legend',
    descPt: 'Alcance o amanhecer na dificuldade Pesadelo ou Hardcore.',
    descEn: 'Reach dawn on Nightmare or Hardcore difficulty.'
  }
];

export class ProgressionSystem {
  constructor() {
    this.data = this.load();
    this.onLevelUp = null;
    this.onAchievement = null;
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
      notesFound: [],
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

  unlockAchievement(id) {
    if (this.data.achievements.includes(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    this.data.achievements.push(id);
    this.save();
    if (this.onAchievement) this.onAchievement(def);
    return true;
  }

  resetForHardcoreDeath() {
    const keptAchievements = [...this.data.achievements];
    const keptNotes = [...this.data.notesFound];
    this.data = this.defaultState();
    this.data.achievements = keptAchievements;
    this.data.notesFound = keptNotes;
    this.save();
  }
}
