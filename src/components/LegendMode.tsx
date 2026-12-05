import React from 'react';
import {Check, Lock, Sparkles} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {getLevelForXp, getUnlockedScenesForLevel, LEGEND_LEVELS, STAGE_SCENES} from '../engine/legend';

export const LegendMode: React.FC = () => {
  const {profile, updateProfile} = useApp();
  const currentLevel = getLevelForXp(profile.xp);
  const unlockedScenes = getUnlockedScenesForLevel(currentLevel.level);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Modo Lenda</h1>
          <p className="text-sm text-zinc-400">
            Evolua por 10 patamares de carreira e desbloqueie cenários exclusivos para a Bateria Livre.
          </p>
        </div>
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-right">
          <div className="text-xs text-amber-300">Patamar Atual</div>
          <div className="font-semibold text-white">
            Nível {currentLevel.level} · {currentLevel.title} ({profile.xp.toLocaleString('pt-BR')} XP)
          </div>
        </div>
      </div>

      {/* 10 Progressive Levels */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-white uppercase">Jornada em 10 Níveis</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {LEGEND_LEVELS.map((lvl) => {
            const reached = currentLevel.level >= lvl.level;
            const isCurrent = currentLevel.level === lvl.level;
            return (
              <div
                key={lvl.level}
                className={`rounded-xl border p-4 transition ${
                  isCurrent
                    ? 'border-amber-400 bg-amber-500/10'
                    : reached
                      ? 'border-zinc-700 bg-zinc-900/80'
                      : 'border-zinc-800/80 bg-zinc-950 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-amber-400">Nível {lvl.level}</span>
                  {reached ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                </div>
                <h3 className="mt-2 text-sm font-semibold text-white">{lvl.title}</h3>
                <div className="mt-1 font-mono-tabular text-xs text-zinc-400">
                  {lvl.minXp.toLocaleString('pt-BR')} XP
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{lvl.perkDescription}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8 Progressive Stage Scenes */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white uppercase">Cenários Progressivos</h2>
          <p className="text-xs text-zinc-400">
            Selecione um cenário desbloqueado para aplicar na Bateria Livre e no painel principal.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STAGE_SCENES.map((scene) => {
            const unlocked = unlockedScenes.includes(scene.id);
            const active = profile.selectedScene === scene.id;
            return (
              <div
                key={scene.id}
                className={`overflow-hidden rounded-xl border ${
                  active
                    ? 'border-amber-400 bg-zinc-900'
                    : unlocked
                      ? 'border-zinc-800 bg-zinc-900/60'
                      : 'border-zinc-800/60 bg-zinc-950 opacity-70'
                }`}
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-zinc-950">
                  {scene.backdropImage ? (
                    <img
                      src={scene.backdropImage}
                      alt={scene.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className={`h-full w-full bg-gradient-to-br ${scene.ambientClass} flex items-center justify-center`}>
                      <Sparkles className="h-6 w-6 text-amber-400/60" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-2 left-3 text-xs font-semibold text-white">{scene.name}</div>
                </div>
                <div className="p-4">
                  <p className="text-xs text-zinc-400">{scene.description}</p>
                  <div className="mt-3">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => updateProfile((p) => ({...p, selectedScene: scene.id}))}
                        className={`w-full rounded-lg py-2 text-xs font-semibold transition ${
                          active
                            ? 'bg-amber-500 text-zinc-950'
                            : 'border border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-amber-500/50'
                        }`}
                      >
                        {active ? 'Cenário Selecionado' : 'Usar este Cenário'}
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 py-2 text-xs text-zinc-500">
                        <Lock className="h-3.5 w-3.5" />
                        Requer Nível {scene.requiredLevel}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
