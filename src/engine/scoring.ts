import type {DifficultyLevel, HitJudgement, RhythmChart} from '../types/domain';

export interface TimingWindowsMs {
  perfect: number;
  great: number;
  good: number;
  earlyLate: number;
}

export const DIFFICULTY_WINDOWS: Record<DifficultyLevel, TimingWindowsMs> = {
  Iniciante: {perfect: 65, great: 115, good: 165, earlyLate: 220},
  Intermediário: {perfect: 52, great: 95, good: 140, earlyLate: 190},
  Avançado: {perfect: 42, great: 78, good: 118, earlyLate: 165},
  Profissional: {perfect: 34, great: 64, good: 98, earlyLate: 140},
  Lenda: {perfect: 26, great: 50, good: 80, earlyLate: 115},
};

export const JUDGEMENT_BASE_POINTS: Record<HitJudgement, number> = {
  Perfeito: 300,
  Excelente: 220,
  Bom: 140,
  Adiantado: 75,
  Atrasado: 75,
  Erro: 0,
};

export function evaluateTimingDelta(deltaMs: number, difficulty: DifficultyLevel): HitJudgement {
  const abs = Math.abs(deltaMs);
  const w = DIFFICULTY_WINDOWS[difficulty];
  if (abs <= w.perfect) return 'Perfeito';
  if (abs <= w.great) return 'Excelente';
  if (abs <= w.good) return 'Bom';
  if (abs <= w.earlyLate) {
    return deltaMs < 0 ? 'Adiantado' : 'Atrasado';
  }
  return 'Erro';
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 30) return 4;
  if (combo >= 20) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
}

export interface HitSummaryCounts {
  Perfeito: number;
  Excelente: number;
  Bom: number;
  Adiantado: number;
  Atrasado: number;
  Erro: number;
}

export interface ScoreEvaluationResult {
  score: number;
  accuracy: number;
  maxCombo: number;
  counts: HitSummaryCounts;
}

export function computeMaxTheoreticalScore(noteCount: number, fillCount?: number): number {
  const maxFills = typeof fillCount === 'number' ? fillCount : noteCount;
  let total = 0;
  for (let i = 1; i <= noteCount; i++) {
    const mult = getComboMultiplier(i);
    total += Math.round(JUDGEMENT_BASE_POINTS.Perfeito * mult);
  }
  return total + maxFills * 150;
}

export function evaluateEventSequence(
  chart: RhythmChart,
  events: Array<{noteId: string; deltaMs: number; isFill?: boolean}>,
): {valid: boolean; reason?: string; result?: ScoreEvaluationResult} {
  if (!Array.isArray(events) || events.length > chart.notes.length * 2) {
    return {valid: false, reason: 'Contagem de eventos incompatível com a partitura.'};
  }
  const noteMap = new Map(chart.notes.map((n) => [n.id, n]));
  const seenNoteIds = new Set<string>();
  const counts: HitSummaryCounts = {
    Perfeito: 0,
    Excelente: 0,
    Bom: 0,
    Adiantado: 0,
    Atrasado: 0,
    Erro: 0,
  };

  let score = 0;
  let combo = 0;
  let maxCombo = 0;

  for (const ev of events) {
    if (typeof ev.noteId !== 'string' || typeof ev.deltaMs !== 'number' || !Number.isFinite(ev.deltaMs)) {
      return {valid: false, reason: 'Evento com formato inválido.'};
    }
    const targetNote = noteMap.get(ev.noteId);
    if (!targetNote) {
      return {valid: false, reason: 'Referência de nota inexistente na partitura.'};
    }
    if (seenNoteIds.has(ev.noteId)) {
      return {valid: false, reason: 'Tentativa de duplicação de nota detectada.'};
    }
    seenNoteIds.add(ev.noteId);

    const judgement = evaluateTimingDelta(ev.deltaMs, chart.difficulty);
    counts[judgement] += 1;

    if (judgement === 'Erro') {
      combo = 0;
    } else {
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      const mult = getComboMultiplier(combo);
      const base = JUDGEMENT_BASE_POINTS[judgement];
      const fillBonus = targetNote.isFill && (judgement === 'Perfeito' || judgement === 'Excelente') ? 150 : 0;
      score += Math.round(base * mult) + fillBonus;
    }
  }

  // Unhit notes count as Erro
  const missedCount = Math.max(0, chart.notes.length - seenNoteIds.size);
  counts.Erro += missedCount;

  const totalNotes = Math.max(1, chart.notes.length);
  const weightedHits =
    counts.Perfeito * 1 +
    counts.Excelente * 0.85 +
    counts.Bom * 0.65 +
    (counts.Adiantado + counts.Atrasado) * 0.35;
  const accuracy = Number(((weightedHits / totalNotes) * 100).toFixed(1));

  return {
    valid: true,
    result: {
      score,
      accuracy,
      maxCombo,
      counts,
    },
  };
}
