import React, {useMemo, useState} from 'react';
import {AlertTriangle, Award, ShieldCheck, User} from 'lucide-react';
import {useApp} from '../context/AppContext';

type RankingTab = 'local' | 'online' | 'championship';

export const WorldRankings: React.FC = () => {
  const {profile, rankings, serverHealth} = useApp();
  const [tab, setTab] = useState<RankingTab>('local');
  const [categoryFilter, setCategoryFilter] = useState<string>('todas');

  const dbReady = Boolean(serverHealth?.dbConfigured);

  const onlineItems = useMemo(() => {
    const base = rankings.filter((r) => (tab === 'championship' ? r.source === 'championship' : r.source === 'online'));
    if (categoryFilter === 'todas') return base;
    return base.filter((r) => r.category === categoryFilter || r.difficulty === categoryFilter);
  }, [rankings, tab, categoryFilter]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white uppercase">Ranking Mundial e Recordes</h1>
        <p className="text-sm text-zinc-400">
          Separação transparente entre recordes pessoais locais, pontuações validadas online e campeonatos oficiais.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'local' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Recordes Pessoais Locais
          </button>
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'online' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Resultados Online Validados
          </button>
          <button
            type="button"
            onClick={() => setTab('championship')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'championship' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Campeonatos Oficiais
          </button>
        </div>

        {tab !== 'local' && (
          <select
            aria-label="Filtrar ranking"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          >
            <option value="todas">Todas as categorias</option>
            <option value="rhythm">Desafio Rítmico</option>
            <option value="Iniciante">Iniciante</option>
            <option value="Intermediário">Intermediário</option>
            <option value="Avançado">Avançado</option>
            <option value="Profissional">Profissional</option>
            <option value="Lenda">Lenda</option>
          </select>
        )}
      </div>

      {tab === 'local' ? (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
          {profile.localRecords.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-400">
              Nenhum recorde local registrado ainda. Conclua partidas no Desafio Rítmico, Quiz ou Adivinhe a Bateria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-zinc-950 text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Modo / Título</th>
                    <th className="px-4 py-3">Dificuldade</th>
                    <th className="px-4 py-3 text-right">Pontuação</th>
                    <th className="px-4 py-3 text-right">Precisão</th>
                    <th className="px-4 py-3 text-right">Combo</th>
                    <th className="px-4 py-3 text-right">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {profile.localRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-zinc-900">
                      <td className="px-4 py-3 font-medium text-white">{rec.title}</td>
                      <td className="px-4 py-3 text-xs text-zinc-400">{rec.difficulty || '—'}</td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-amber-400">
                        {rec.score.toLocaleString('pt-BR')}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right text-zinc-300">
                        {rec.accuracy !== undefined ? `${rec.accuracy}%` : '—'}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right text-zinc-300">
                        {rec.maxCombo !== undefined ? rec.maxCombo : '—'}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right text-xs text-zinc-400">
                        {new Date(rec.date).toLocaleDateString('pt-BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : !dbReady ? (
        <div className="rounded-xl border border-amber-500/30 bg-zinc-900/80 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Ranking online aguardando banco de dados persistente</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Este aplicativo não exibe participantes simulados nem pontuações fictícias. Quando o banco PostgreSQL /
                Supabase estiver conectado, todos os resultados validados pelo servidor aparecerão aqui em tempo real.
              </p>
            </div>
          </div>
        </div>
      ) : onlineItems.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
          Nenhum resultado validado registrado nesta categoria até o momento.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950 text-xs text-zinc-400 uppercase">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Baterista</th>
                  <th className="px-4 py-3">Modo / Nível</th>
                  <th className="px-4 py-3 text-right">Pontuação</th>
                  <th className="px-4 py-3 text-right">Precisão</th>
                  <th className="px-4 py-3 text-right">Combo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {onlineItems.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-zinc-900">
                    <td className="font-mono-tabular px-4 py-3 font-semibold text-amber-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-white">{entry.nickname}</td>
                    <td className="px-4 py-3 text-xs text-zinc-400">
                      {entry.mode || entry.category} {entry.difficulty ? `· ${entry.difficulty}` : ''}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-white">
                      {entry.score.toLocaleString('pt-BR')}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-zinc-300">
                      {entry.accuracy !== undefined ? `${entry.accuracy}%` : '—'}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-zinc-300">
                      {entry.maxCombo !== undefined ? entry.maxCombo : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
