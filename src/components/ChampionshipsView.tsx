import React from 'react';
import {AlertCircle, Calendar, Flame, Trophy} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const ChampionshipsView: React.FC = () => {
  const {championships, serverHealth, setActiveSection} = useApp();
  const dbReady = Boolean(serverHealth?.dbConfigured);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Campeonatos Oficiais</h1>
          <p className="text-sm text-zinc-400">
            Competições validadas pelo relógio oficial do servidor e banco de dados persistente.
          </p>
        </div>
        {serverHealth?.serverTime && (
          <div className="font-mono-tabular text-xs text-zinc-400">
            Horário do servidor: {new Date(serverHealth.serverTime).toLocaleString('pt-BR')}
          </div>
        )}
      </div>

      {!dbReady ? (
        <div className="rounded-2xl border border-amber-500/30 bg-zinc-900/80 p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h2 className="text-base font-semibold text-white">Campeonatos oficiais temporariamente indisponíveis</h2>
              <p className="mt-1 text-sm text-zinc-300">
                Para garantir integridade de horários e classificação oficial, os campeonatos permanecem desabilitados
                enquanto o banco de dados persistente (Supabase / PostgreSQL) não estiver conectado ao servidor.
              </p>
              <p className="mt-2 text-xs text-zinc-400">
                Todos os modos locais (Bateria Livre, Desafio Rítmico, Quiz, Adivinhe a Bateria e Minha Coleção)
                continuam operando normalmente.
              </p>
            </div>
          </div>
        </div>
      ) : championships.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
          <Trophy className="mx-auto h-10 w-10 text-zinc-500" />
          <h2 className="mt-3 text-base font-semibold text-white">Nenhum campeonato publicado no momento</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Os campeonatos diários, semanais, mensais e especiais são cadastrados pela equipe JM DRUMS ABC no Painel
            Administrativo.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {championships.map((c) => (
            <div key={c.id} className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/75 p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-400">
                    {c.challengeScope} · {c.status}
                  </span>
                  <span className="text-zinc-400">
                    {c.style} · {c.difficulty}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-white">{c.name}</h3>
                <p className="mt-1 text-sm text-zinc-300">{c.description}</p>

                <div className="mt-4 space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-amber-400" />
                    <span>
                      {new Date(c.startsAt).toLocaleString('pt-BR')} até {new Date(c.endsAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <div>Critério: {c.scoringCriteria}</div>
                  <div>Participantes registrados: {c.participantsCount}</div>
                  {c.prizeAuthorized && c.prizeDescription && (
                    <div className="font-medium text-amber-300">Premiação autorizada: {c.prizeDescription}</div>
                  )}
                </div>

                <details className="mt-3 text-xs text-zinc-400">
                  <summary className="cursor-pointer font-medium text-zinc-300">Ler regulamento completo</summary>
                  <p className="mt-2 leading-relaxed">{c.rules}</p>
                </details>
              </div>

              <div className="mt-5 flex items-center gap-3">
                {c.status === 'Ativo' && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('rhythm')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Competir no Desafio Rítmico
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveSection('rankings')}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200"
                >
                  Ver Classificação
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
