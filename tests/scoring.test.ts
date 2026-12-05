import {describe, expect, it} from 'vitest';
import {generateOriginalChart} from '../src/engine/charts.ts';
import {
  computeMaxTheoreticalScore,
  evaluateEventSequence,
  evaluateTimingDelta,
  getComboMultiplier,
} from '../src/engine/scoring.ts';

describe('Motor de Pontuação e Precisão Rítmica', () => {
  it('classifica corretamente as janelas de precisão conforme dificuldade', () => {
    expect(evaluateTimingDelta(10, 'Iniciante')).toBe('Perfeito');
    expect(evaluateTimingDelta(85, 'Iniciante')).toBe('Excelente');
    expect(evaluateTimingDelta(135, 'Iniciante')).toBe('Bom');
    expect(evaluateTimingDelta(-190, 'Iniciante')).toBe('Adiantado');
    expect(evaluateTimingDelta(190, 'Iniciante')).toBe('Atrasado');
    expect(evaluateTimingDelta(260, 'Iniciante')).toBe('Erro');

    // Janela mais estrita no nível Lenda
    expect(evaluateTimingDelta(40, 'Lenda')).toBe('Excelente');
    expect(evaluateTimingDelta(150, 'Lenda')).toBe('Erro');
  });

  it('calcula multiplicadores progressivos de combo corretamente', () => {
    expect(getComboMultiplier(0)).toBe(1);
    expect(getComboMultiplier(5)).toBe(1.5);
    expect(getComboMultiplier(12)).toBe(2);
    expect(getComboMultiplier(25)).toBe(3);
    expect(getComboMultiplier(35)).toBe(4);
  });

  it('valida sequência real de eventos e bloqueia duplicações ou notas falsas', () => {
    const chart = generateOriginalChart('Rock', 'Iniciante', 'Clássico');
    const fillCount = chart.notes.filter((n) => n.isFill).length;
    const maxScore = computeMaxTheoreticalScore(chart.notes.length, fillCount);

    const perfectEvents = chart.notes.map((n) => ({noteId: n.id, deltaMs: 5}));
    const evalOk = evaluateEventSequence(chart, perfectEvents);
    expect(evalOk.valid).toBe(true);
    expect(evalOk.result?.accuracy).toBe(100);
    expect(evalOk.result?.score).toBeLessThanOrEqual(maxScore);

    // Tentativa de duplicar nota deve ser rejeitada
    const dupEvents = [...perfectEvents, perfectEvents[0]];
    const evalDup = evaluateEventSequence(chart, dupEvents);
    expect(evalDup.valid).toBe(false);

    // Nota inexistente deve ser rejeitada
    const fakeEval = evaluateEventSequence(chart, [{noteId: 'nota-inventada', deltaMs: 0}]);
    expect(fakeEval.valid).toBe(false);
  });
});
