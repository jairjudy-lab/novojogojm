import type {StageSceneId} from '../types/domain';

export interface LegendLevelDef {
  level: number;
  title: string;
  minXp: number;
  unlocksScene?: StageSceneId;
  rewardPoints: number;
  perkDescription: string;
}

export interface StageSceneDef {
  id: StageSceneId;
  name: string;
  requiredLevel: number;
  description: string;
  backdropImage?: string;
  ambientClass: string;
}

export const STAGE_SCENES: StageSceneDef[] = [
  {
    id: 'garagem',
    name: 'Garagem',
    requiredLevel: 1,
    description: 'Ensaio inicial com iluminação direta e acústica crua.',
    ambientClass: 'from-zinc-900 via-zinc-950 to-black',
  },
  {
    id: 'pub-rock',
    name: 'Pub de Rock',
    requiredLevel: 2,
    description: 'Palco intimista com luz âmbar quente e madeira envelhecida.',
    ambientClass: 'from-amber-950/50 via-zinc-950 to-black',
  },
  {
    id: 'showroom-jm',
    name: 'Showroom JM Drums',
    requiredLevel: 3,
    description: 'Exposição oficial JM DRUMS ABC com refletores de estúdio.',
    backdropImage: '/src/assets/images/stage_studio_pro_1796495653391.jpg',
    ambientClass: 'from-amber-900/30 via-zinc-950 to-black',
  },
  {
    id: 'palco-70s',
    name: 'Palco dos Anos 70',
    requiredLevel: 4,
    description: 'Cortinas de veludo, amplificadores valvulados e brilho tungstênio.',
    backdropImage: '/src/assets/images/stage_vintage_70s_1796495652681.jpg',
    ambientClass: 'from-orange-950/40 via-zinc-950 to-black',
  },
  {
    id: 'estudio-pro',
    name: 'Estúdio Profissional',
    requiredLevel: 5,
    description: 'Sala viva tratada acusticamente com captação multi-microfone.',
    backdropImage: '/src/assets/images/stage_studio_pro_1796495653391.jpg',
    ambientClass: 'from-stone-900/60 via-zinc-950 to-black',
  },
  {
    id: 'palco-80s',
    name: 'Palco dos Anos 80',
    requiredLevel: 7,
    description: 'Estrutura metálica cromada e iluminação dramática de turnê.',
    backdropImage: '/src/assets/images/stage_cinematic_hero_1796495652762.jpg',
    ambientClass: 'from-amber-950/45 via-zinc-950 to-black',
  },
  {
    id: 'festival',
    name: 'Festival de Música',
    requiredLevel: 8,
    description: 'Palco aberto ao entardecer com grande público e treliças douradas.',
    backdropImage: '/src/assets/images/stage_cinematic_hero_1796495652762.jpg',
    ambientClass: 'from-yellow-950/40 via-zinc-950 to-black',
  },
  {
    id: 'grande-arena',
    name: 'Grande Arena',
    requiredLevel: 10,
    description: 'Estádio lotado sob feixes dourados do palco principal.',
    backdropImage: '/src/assets/images/stage_arena_festival_1796495654444.jpg',
    ambientClass: 'from-amber-900/50 via-zinc-950 to-black',
  },
];

export const LEGEND_LEVELS: LegendLevelDef[] = [
  {
    level: 1,
    title: 'Aprendiz',
    minXp: 0,
    unlocksScene: 'garagem',
    rewardPoints: 0,
    perkDescription: 'Acesso completo à Bateria Livre e modos de treinamento.',
  },
  {
    level: 2,
    title: 'Baterista de Garagem',
    minXp: 350,
    unlocksScene: 'pub-rock',
    rewardPoints: 150,
    perkDescription: 'Desbloqueia o cenário Pub de Rock.',
  },
  {
    level: 3,
    title: 'Baterista de Banda',
    minXp: 900,
    unlocksScene: 'showroom-jm',
    rewardPoints: 250,
    perkDescription: 'Desbloqueia o cenário Showroom JM Drums.',
  },
  {
    level: 4,
    title: 'Baterista de Palco',
    minXp: 1700,
    unlocksScene: 'palco-70s',
    rewardPoints: 400,
    perkDescription: 'Desbloqueia o cenário Palco dos Anos 70.',
  },
  {
    level: 5,
    title: 'Baterista de Estúdio',
    minXp: 2800,
    unlocksScene: 'estudio-pro',
    rewardPoints: 550,
    perkDescription: 'Desbloqueia o cenário Estúdio Profissional.',
  },
  {
    level: 6,
    title: 'Baterista Profissional',
    minXp: 4200,
    rewardPoints: 750,
    perkDescription: 'Bônus de prestígio e selo Profissional no perfil.',
  },
  {
    level: 7,
    title: 'Mestre do Ritmo',
    minXp: 6000,
    unlocksScene: 'palco-80s',
    rewardPoints: 1000,
    perkDescription: 'Desbloqueia o cenário Palco dos Anos 80.',
  },
  {
    level: 8,
    title: 'Estrela do Rock',
    minXp: 8300,
    unlocksScene: 'festival',
    rewardPoints: 1300,
    perkDescription: 'Desbloqueia o cenário Festival de Música.',
  },
  {
    level: 9,
    title: 'Ícone da Bateria',
    minXp: 11200,
    rewardPoints: 1700,
    perkDescription: 'Insígnia Ícone da Bateria e acesso ao patamar final.',
  },
  {
    level: 10,
    title: 'Lenda JM Drums',
    minXp: 15000,
    unlocksScene: 'grande-arena',
    rewardPoints: 2500,
    perkDescription: 'Título máximo e desbloqueio do cenário Grande Arena.',
  },
];

export function getLevelForXp(xp: number): LegendLevelDef {
  let current = LEGEND_LEVELS[0];
  for (const def of LEGEND_LEVELS) {
    if (xp >= def.minXp) {
      current = def;
    }
  }
  return current;
}

export function getNextLevel(xp: number): LegendLevelDef | null {
  const current = getLevelForXp(xp);
  return LEGEND_LEVELS.find((l) => l.level === current.level + 1) ?? null;
}

export function getUnlockedScenesForLevel(level: number): StageSceneId[] {
  return STAGE_SCENES.filter((s) => s.requiredLevel <= level).map((s) => s.id);
}

export function computeUnclaimedLevelRewards(
  xp: number,
  claimedRewards: string[],
): {newRewardIds: string[]; bonusPoints: number} {
  const currentLevel = getLevelForXp(xp).level;
  const claimedSet = new Set(claimedRewards);
  const newRewardIds: string[] = [];
  let bonusPoints = 0;

  for (const lvl of LEGEND_LEVELS) {
    if (lvl.level <= currentLevel && lvl.rewardPoints > 0) {
      const key = `legend-lvl-${lvl.level}`;
      if (!claimedSet.has(key)) {
        newRewardIds.push(key);
        bonusPoints += lvl.rewardPoints;
      }
    }
  }
  return {newRewardIds, bonusPoints};
}
