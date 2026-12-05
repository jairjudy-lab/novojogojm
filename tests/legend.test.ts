import {describe, expect, it} from 'vitest';
import {
  computeUnclaimedLevelRewards,
  getLevelForXp,
  getNextLevel,
  getUnlockedScenesForLevel,
  LEGEND_LEVELS,
} from '../src/engine/legend.ts';

describe('Modo Lenda e Progressão de Cenários', () => {
  it('resolve corretamente os 10 níveis e próximo marco de XP', () => {
    expect(getLevelForXp(0).level).toBe(1);
    expect(getLevelForXp(0).title).toBe('Aprendiz');
    expect(getLevelForXp(15000).level).toBe(10);
    expect(getLevelForXp(15000).title).toBe('Lenda JM Drums');
    expect(getNextLevel(15000)).toBeNull();
    expect(LEGEND_LEVELS).toHaveLength(10);
  });

  it('desbloqueia os 8 cenários progressivos conforme o nível', () => {
    expect(getUnlockedScenesForLevel(1)).toEqual(['garagem']);
    expect(getUnlockedScenesForLevel(4)).toContain('palco-70s');
    expect(getUnlockedScenesForLevel(10)).toHaveLength(8);
  });

  it('evita duplicação indevida de recompensas de nível', () => {
    const firstClaim = computeUnclaimedLevelRewards(1000, []);
    expect(firstClaim.newRewardIds).toEqual(['legend-lvl-2', 'legend-lvl-3']);
    expect(firstClaim.bonusPoints).toBe(400);

    const secondClaim = computeUnclaimedLevelRewards(1000, firstClaim.newRewardIds);
    expect(secondClaim.newRewardIds).toEqual([]);
    expect(secondClaim.bonusPoints).toBe(0);
  });
});
