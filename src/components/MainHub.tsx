import React, {useState} from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Disc3,
  Drum,
  Eye,
  Flame,
  Layers,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Trophy,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {ACHIEVEMENTS} from '../data/seedData';
import {getLevelForXp, getNextLevel, STAGE_SCENES} from '../engine/legend';
import type {AppSectionId} from '../types/domain';

interface ModuleCardItem {
  id: AppSectionId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{className?: string}>;
  group: 'Jogar' | 'Evolução' | 'JM Drums';
}

const MODULES: ModuleCardItem[] = [
  {
    id: 'free-drum',
    title: 'Bateria Livre',
    subtitle: 'Simulador acústico multitoque, teclado, MIDI e gravação local.',
    icon: Drum,
    group: 'Jogar',
  },
  {
    id: 'rhythm',
    title: 'Desafio Rítmico',
    subtitle: 'Partituras originais sincronizadas ao relógio de áudio.',
    icon: Flame,
    group: 'Jogar',
  },
  {
    id: 'guess-drum',
    title: 'Adivinhe a Bateria',
    subtitle: 'Identificação visual de marcas, canoas, plaquetas e cascos.',
    icon: Eye,
    group: 'Jogar',
  },
  {
    id: 'quiz',
    title: 'Quiz do Baterista',
    subtitle: 'Perguntas verificadas em 10 categorias técnicas e históricas.',
    icon: BookOpen,
    group: 'Jogar',
  },
  {
    id: 'collection',
    title: 'Minha Coleção',
    subtitle: 'Acervo colecionável desbloqueável por experiência e conquistas.',
    icon: Layers,
    group: 'Evolução',
  },
  {
    id: 'legend',
    title: 'Modo Lenda',
    subtitle: 'Jornada de 10 níveis e 8 cenários progressivos de palco.',
    icon: Sparkles,
    group: 'Evolução',
  },
  {
    id: 'championships',
    title: 'Campeonatos',
    subtitle: 'Competições oficiais gerenciadas com horário do servidor.',
    icon: Trophy,
    group: 'Evolução',
  },
  {
    id: 'rankings',
    title: 'Ranking Mundial',
    subtitle: 'Recordes pessoais locais e classificações online validadas.',
    icon: Award,
    group: 'Evolução',
  },
  {
    id: 'catalog',
    title: 'Catálogo JM Drums',
    subtitle: 'Instrumentos, caixas, pratos, ferragens e raridades disponíveis.',
    icon: ShoppingBag,
    group: 'JM Drums',
  },
  {
    id: 'showroom',
    title: 'Showroom JM Drums',
    subtitle: 'Conheça a loja, luthieria, restauração e atendimento direto.',
    icon: Store,
    group: 'JM Drums',
  },
  {
    id: 'settings',
    title: 'Configurações',
    subtitle: 'Calibração de latência, mapeamento de teclas, MIDI e offline.',
    icon: Settings,
    group: 'JM Drums',
  },
  {
    id: 'admin',
    title: 'Painel Administrativo',
    subtitle: 'Gestão protegida de catálogo, perguntas, samples e campeonatos.',
    icon: Shield,
    group: 'JM Drums',
  },
];

export const MainHub: React.FC = () => {
  const {
    profile,
    updateProfile,
    setActiveSection,
    challenges,
    claimChallenge,
    campaigns,
    settings,
    setShowIntro,
  } = useApp();

  const [editingNick, setEditingNick] = useState(false);
  const [nickInput, setNickInput] = useState(profile.nickname);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);

  const levelDef = getLevelForXp(profile.xp);
  const nextLevel = getNextLevel(profile.xp);
  const currentScene = STAGE_SCENES.find((s) => s.id === profile.selectedScene) || STAGE_SCENES[0];

  const xpProgressPct = nextLevel
    ? Math.min(100, Math.round(((profile.xp - levelDef.minXp) / (nextLevel.minXp - levelDef.minXp)) * 100))
    : 100;

  const saveNickname = () => {
    const clean = nickInput.trim().slice(0, 32);
    if (clean.length >= 2) {
      updateProfile((p) => ({...p, nickname: clean}));
    } else {
      setNickInput(profile.nickname);
    }
    setEditingNick(false);
  };

  const activeCampaigns = campaigns.filter((c) => c.active);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
        <div className="absolute inset-0">
          <img
            src={currentScene.backdropImage || '/src/assets/images/stage_cinematic_hero_1796495652762.jpg'}
            alt={currentScene.name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/85 to-[#09090b]/45" />
        </div>

        <div className="relative z-10 grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium tracking-wider text-amber-400 uppercase">
              <span>{settings.companyName}</span>
              <span aria-hidden="true">·</span>
              <span>Cenário: {currentScene.name}</span>
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-5xl lg:text-6xl">
              JM DRUMS <span className="text-gold-metallic">CHALLENGE</span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
              {settings.slogan} Estude ritmos originais com precisão de estúdio, toque bateria com áudio de baixa
              latência ou conexão MIDI e explore o acervo da JM DRUMS ABC.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('free-drum')}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
              >
                <Drum className="h-4 w-4" />
                Abrir Bateria Livre
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('rhythm')}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/90 px-5 py-3 text-sm font-medium text-zinc-100 transition hover:border-amber-500/50"
              >
                <Flame className="h-4 w-4 text-amber-400" />
                Desafio Rítmico
              </button>
              <button
                type="button"
                onClick={() => setShowIntro(true)}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-3 text-xs font-medium text-zinc-400 transition hover:text-white"
              >
                <Compass className="h-3.5 w-3.5" />
                Rever abertura
              </button>
            </div>
          </div>

          {/* Player Status Summary */}
          <div className="surface-graphite rounded-xl border border-zinc-800 p-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-400">Perfil do Baterista</div>
                {editingNick ? (
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={nickInput}
                      onChange={(e) => setNickInput(e.target.value)}
                      maxLength={32}
                      className="w-40 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={saveNickname}
                      className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-zinc-950"
                    >
                      Salvar
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-lg font-semibold text-white">{profile.nickname}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNickInput(profile.nickname);
                        setEditingNick(true);
                      }}
                      className="text-xs text-amber-400 hover:underline"
                    >
                      Editar
                    </button>
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-xs text-zinc-400">Patamar</div>
                <div className="text-sm font-semibold text-amber-400">
                  Nível {levelDef.level} · {levelDef.title}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-400">
                <span className="tabular-nums font-mono-tabular">{profile.xp.toLocaleString('pt-BR')} XP</span>
                <span className="tabular-nums font-mono-tabular">
                  {nextLevel ? `Próximo: ${nextLevel.minXp.toLocaleString('pt-BR')} XP` : 'Patamar Máximo'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-300"
                  style={{width: `${xpProgressPct}%`}}
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-zinc-800/80 pt-4 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-semibold text-white">
                  {profile.virtualPoints.toLocaleString('pt-BR')}
                </div>
                <div className="text-xs text-zinc-400">Pontos Virtuais</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-semibold text-white">
                  {profile.achievements.length}/{ACHIEVEMENTS.length}
                </div>
                <div className="text-xs text-zinc-400">Conquistas</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-semibold text-white">
                  {profile.unlockedCollectionIds.length}
                </div>
                <div className="text-xs text-zinc-400">Baterias</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Admin Commercial Campaigns */}
      {activeCampaigns.length > 0 && (
        <section aria-label="Campanhas JM Drums" className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Campanhas JM DRUMS ABC</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {activeCampaigns.map((camp) => (
              <div
                key={camp.id}
                className="flex flex-col justify-between rounded-xl border border-amber-500/30 bg-zinc-900/80 p-5"
              >
                <div>
                  <h3 className="text-base font-semibold text-amber-300">{camp.title}</h3>
                  <p className="mt-1 text-sm text-zinc-300">{camp.description}</p>
                  {camp.couponCode && (
                    <p className="mt-2 font-mono-tabular text-xs text-zinc-400">
                      Cupom: <strong className="text-white">{camp.couponCode}</strong>
                    </p>
                  )}
                </div>
                {camp.ctaTarget && (
                  <button
                    type="button"
                    onClick={() => setActiveSection(camp.ctaTarget!)}
                    className="mt-4 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300"
                  >
                    {camp.ctaLabel || 'Acessar'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 12 Core Modules Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
              Módulos da Plataforma
            </h2>
            <p className="text-sm text-zinc-400">
              Acesse os jogos musicais, evolução de carreira, loja oficial e painel de administração.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveSection(mod.id)}
                className="group flex flex-col justify-between rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/50 hover:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-950 text-amber-400 transition-colors group-hover:border-amber-500/40">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-medium text-zinc-500">{mod.group}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white group-hover:text-amber-300">
                    {mod.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{mod.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-zinc-400 group-hover:text-amber-400">
                  <span>Abrir módulo</span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily & Weekly Challenges + Achievements */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white uppercase">Desafios Diários e Semanais</h2>
            {claimMessage && <span className="text-xs font-medium text-amber-400">{claimMessage}</span>}
          </div>
          <div className="space-y-3">
            {challenges.map((ch) => {
              const currentVal =
                ch.metric === 'unlockedCollectionCount'
                  ? profile.unlockedCollectionIds.length
                  : Number(profile.stats[ch.metric] || 0);
              const pct = Math.min(100, Math.round((currentVal / ch.target) * 100));
              const claimed = profile.claimedRewards.includes(`challenge-${ch.id}`);
              const ready = currentVal >= ch.target && !claimed;

              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <span className="font-medium text-amber-400">{ch.scope}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          +{ch.rewardXp} XP / +{ch.rewardPoints} pts
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-white">{ch.title}</h3>
                      <p className="text-xs text-zinc-400">{ch.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        const res = claimChallenge(ch);
                        setClaimMessage(res.message);
                      }}
                      className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                        claimed
                          ? 'border border-zinc-700 bg-zinc-800 text-zinc-400'
                          : ready
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                            : 'border border-zinc-800 bg-zinc-950 text-zinc-500'
                      }`}
                    >
                      {claimed ? 'Resgatado' : ready ? 'Resgatar' : `${Math.min(currentVal, ch.target)}/${ch.target}`}
                    </button>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <h2 className="font-display text-2xl font-bold text-white uppercase">Conquistas e Medalhas</h2>
          <div className="space-y-2.5">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = profile.achievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                    unlocked
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-zinc-800/80 bg-zinc-900/40 opacity-75'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      unlocked
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                        : 'border-zinc-700 bg-zinc-950 text-zinc-500'
                    }`}
                  >
                    {unlocked ? <Check className="h-4 w-4" /> : <Disc3 className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{ach.title}</span>
                      <span className="font-mono-tabular text-xs text-amber-400">+{ach.xpBonus} XP</span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">{ach.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
