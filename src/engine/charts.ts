import type {DifficultyLevel, DrumPieceId, MusicStyle, RhythmChart, RhythmNote} from '../types/domain';

interface StyleTemplate {
  bpmByDiff: Record<DifficultyLevel, number>;
  bars: number;
  description: string;
  pattern: Array<{step: number; pieces: DrumPieceId[]; minDiff: number}>;
  fill: Array<{step: number; pieces: DrumPieceId[]}>;
}

const DIFF_INDEX: Record<DifficultyLevel, number> = {
  Iniciante: 1,
  Intermediário: 2,
  Avançado: 3,
  Profissional: 4,
  Lenda: 5,
};

const STYLE_TEMPLATES: Record<MusicStyle, StyleTemplate> = {
  Rock: {
    bpmByDiff: {Iniciante: 88, Intermediário: 102, Avançado: 118, Profissional: 132, Lenda: 146},
    bars: 8,
    description: 'Condução sólida em colcheias no chimbal com caixa acentuada nos tempos 2 e 4 e viradas clássicas.',
    pattern: [
      {step: 0, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 2, pieces: ['hihat'], minDiff: 2},
      {step: 4, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 6, pieces: ['hihat'], minDiff: 2},
      {step: 8, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 10, pieces: ['kick'], minDiff: 3},
      {step: 11, pieces: ['hihat'], minDiff: 4},
      {step: 12, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 14, pieces: ['hihat'], minDiff: 2},
      {step: 15, pieces: ['snare'], minDiff: 5},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'crash']},
      {step: 4, pieces: ['snare']},
      {step: 6, pieces: ['tom1']},
      {step: 8, pieces: ['tom1']},
      {step: 10, pieces: ['tom2']},
      {step: 12, pieces: ['floorTom']},
      {step: 14, pieces: ['snare']},
    ],
  },
  Metal: {
    bpmByDiff: {Iniciante: 104, Intermediário: 124, Avançado: 144, Profissional: 164, Lenda: 182},
    bars: 8,
    description: 'Bumbo dobrado preciso, condução cortante e ataques de prato sincronizados.',
    pattern: [
      {step: 0, pieces: ['kick', 'ride'], minDiff: 1},
      {step: 2, pieces: ['kick'], minDiff: 3},
      {step: 4, pieces: ['snare', 'ride'], minDiff: 1},
      {step: 6, pieces: ['kick'], minDiff: 4},
      {step: 8, pieces: ['kick', 'ride'], minDiff: 1},
      {step: 10, pieces: ['kick'], minDiff: 2},
      {step: 12, pieces: ['snare', 'ride'], minDiff: 1},
      {step: 14, pieces: ['kick'], minDiff: 3},
      {step: 15, pieces: ['kick'], minDiff: 5},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'crash']},
      {step: 2, pieces: ['snare']},
      {step: 4, pieces: ['snare']},
      {step: 6, pieces: ['tom1']},
      {step: 8, pieces: ['tom2']},
      {step: 10, pieces: ['floorTom']},
      {step: 12, pieces: ['kick', 'crash']},
      {step: 14, pieces: ['snare']},
    ],
  },
  Blues: {
    bpmByDiff: {Iniciante: 76, Intermediário: 88, Avançado: 98, Profissional: 112, Lenda: 124},
    bars: 8,
    description: 'Pulso shuffle cadenciado no prato de condução com dinâmica expressiva na caixa.',
    pattern: [
      {step: 0, pieces: ['kick', 'ride'], minDiff: 1},
      {step: 3, pieces: ['ride'], minDiff: 2},
      {step: 4, pieces: ['snare', 'ride'], minDiff: 1},
      {step: 7, pieces: ['ride'], minDiff: 3},
      {step: 8, pieces: ['kick', 'ride'], minDiff: 1},
      {step: 11, pieces: ['ride'], minDiff: 2},
      {step: 12, pieces: ['snare', 'ride'], minDiff: 1},
      {step: 15, pieces: ['snare'], minDiff: 4},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'crash']},
      {step: 4, pieces: ['snare']},
      {step: 8, pieces: ['tom1']},
      {step: 11, pieces: ['tom2']},
      {step: 14, pieces: ['floorTom']},
    ],
  },
  Jazz: {
    bpmByDiff: {Iniciante: 96, Intermediário: 116, Avançado: 136, Profissional: 158, Lenda: 176},
    bars: 8,
    description: 'Padrão tradicional de ride swing com respostas de caixa e chimbal.',
    pattern: [
      {step: 0, pieces: ['ride', 'kick'], minDiff: 1},
      {step: 4, pieces: ['ride', 'hihat'], minDiff: 1},
      {step: 7, pieces: ['ride'], minDiff: 2},
      {step: 8, pieces: ['ride'], minDiff: 1},
      {step: 10, pieces: ['snare'], minDiff: 3},
      {step: 12, pieces: ['ride', 'hihat'], minDiff: 1},
      {step: 15, pieces: ['ride'], minDiff: 4},
    ],
    fill: [
      {step: 0, pieces: ['crash', 'kick']},
      {step: 3, pieces: ['snare']},
      {step: 6, pieces: ['tom1']},
      {step: 9, pieces: ['snare']},
      {step: 12, pieces: ['floorTom']},
    ],
  },
  Funk: {
    bpmByDiff: {Iniciante: 84, Intermediário: 96, Avançado: 108, Profissional: 120, Lenda: 132},
    bars: 8,
    description: 'Groove sincopado com notas fantasmas na caixa e acentuação de bumbo no contratempo.',
    pattern: [
      {step: 0, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 2, pieces: ['hihat'], minDiff: 2},
      {step: 4, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 7, pieces: ['snare'], minDiff: 3},
      {step: 8, pieces: ['hihat'], minDiff: 1},
      {step: 10, pieces: ['kick'], minDiff: 1},
      {step: 12, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 14, pieces: ['kick'], minDiff: 4},
      {step: 15, pieces: ['snare'], minDiff: 5},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'hihat']},
      {step: 4, pieces: ['snare']},
      {step: 6, pieces: ['snare']},
      {step: 8, pieces: ['tom1']},
      {step: 10, pieces: ['tom2']},
      {step: 12, pieces: ['floorTom']},
      {step: 14, pieces: ['crash', 'kick']},
    ],
  },
  Samba: {
    bpmByDiff: {Iniciante: 88, Intermediário: 104, Avançado: 120, Profissional: 136, Lenda: 152},
    bars: 8,
    description: 'Bumbo característico em dois tempos com condução no prato/chimbal e acentos brasileiros na caixa.',
    pattern: [
      {step: 0, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 3, pieces: ['kick'], minDiff: 2},
      {step: 4, pieces: ['kick', 'snare'], minDiff: 1},
      {step: 6, pieces: ['hihat'], minDiff: 3},
      {step: 8, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 10, pieces: ['snare'], minDiff: 2},
      {step: 11, pieces: ['kick'], minDiff: 4},
      {step: 12, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 14, pieces: ['snare'], minDiff: 3},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'crash']},
      {step: 4, pieces: ['snare']},
      {step: 7, pieces: ['tom1']},
      {step: 10, pieces: ['tom2']},
      {step: 13, pieces: ['floorTom']},
    ],
  },
  Pop: {
    bpmByDiff: {Iniciante: 92, Intermediário: 108, Avançado: 120, Profissional: 130, Lenda: 142},
    bars: 8,
    description: 'Batida direta e limpa com foco total em precisão de tempo e consistência.',
    pattern: [
      {step: 0, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 4, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 6, pieces: ['hihat'], minDiff: 2},
      {step: 8, pieces: ['kick', 'hihat'], minDiff: 1},
      {step: 10, pieces: ['hihat'], minDiff: 3},
      {step: 12, pieces: ['snare', 'hihat'], minDiff: 1},
      {step: 14, pieces: ['kick'], minDiff: 4},
    ],
    fill: [
      {step: 0, pieces: ['kick', 'crash']},
      {step: 4, pieces: ['snare']},
      {step: 8, pieces: ['tom1']},
      {step: 12, pieces: ['floorTom']},
    ],
  },
};

export function generateOriginalChart(
  style: MusicStyle,
  difficulty: DifficultyLevel,
  mode: 'Clássico' | 'Treinamento' | 'Desafio de Viradas' | 'Resistência' | 'Batalha Rítmica' = 'Clássico',
): RhythmChart {
  const tpl = STYLE_TEMPLATES[style];
  const diffLevel = DIFF_INDEX[difficulty];
  const bpm = mode === 'Treinamento' ? Math.round(tpl.bpmByDiff[difficulty] * 0.85) : tpl.bpmByDiff[difficulty];
  const bars = mode === 'Resistência' ? 14 : tpl.bars;
  const stepSec = 60 / bpm / 4; // 16th-note resolution
  const leadInSec = 2.0;

  const notes: RhythmNote[] = [];
  let noteSeq = 1;

  for (let bar = 0; bar < bars; bar++) {
    const isFillBar =
      mode === 'Desafio de Viradas'
        ? bar % 2 === 1
        : bar % 4 === 3;

    const source = isFillBar ? tpl.fill : tpl.pattern.filter((p) => p.minDiff <= diffLevel);
    for (const entry of source) {
      const timeSec = Number((leadInSec + (bar * 16 + entry.step) * stepSec).toFixed(4));
      for (const piece of entry.pieces) {
        notes.push({
          id: `n-${bar}-${entry.step}-${piece}-${noteSeq++}`,
          timeSec,
          piece,
          isFill: isFillBar,
        });
      }
    }
  }

  // Final crash resolution
  const finalTimeSec = Number((leadInSec + bars * 16 * stepSec).toFixed(4));
  notes.push({
    id: `n-final-crash-${noteSeq++}`,
    timeSec: finalTimeSec,
    piece: 'crash',
  });
  notes.push({
    id: `n-final-kick-${noteSeq++}`,
    timeSec: finalTimeSec,
    piece: 'kick',
  });

  return {
    id: `chart-${style.toLowerCase()}-${difficulty.toLowerCase()}-${mode.toLowerCase().replace(/\s+/g, '-')}`,
    title: `${style} Original · ${difficulty}`,
    style,
    difficulty,
    bpm,
    durationSec: Number((finalTimeSec + 1.5).toFixed(2)),
    description: tpl.description,
    notes,
  };
}
