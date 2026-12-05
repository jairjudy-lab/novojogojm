import React, {useMemo, useState} from 'react';
import {Check, ExternalLink, Layers, Lock, Unlock} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {CollectionCategory, CollectionItem, CollectionRarity} from '../types/domain';

const CATEGORIES: Array<'Todas' | CollectionCategory> = [
  'Todas',
  'Clássicas',
  'Vintage',
  'Profissionais',
  'Raridades',
  'Edições especiais',
  'Lendárias',
];

const RARITIES: Array<'Todas' | CollectionRarity> = ['Todas', 'Comum', 'Rara', 'Épica', 'Lendária'];

export const MyCollection: React.FC = () => {
  const {collections, profile, unlockCollectionItem, setActiveSection} = useApp();
  const [catFilter, setCatFilter] = useState<'Todas' | CollectionCategory>('Todas');
  const [rarityFilter, setRarityFilter] = useState<'Todas' | CollectionRarity>('Todas');
  const [selected, setSelected] = useState<CollectionItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return collections.filter(
      (c) =>
        (catFilter === 'Todas' || c.category === catFilter) &&
        (rarityFilter === 'Todas' || c.rarity === rarityFilter),
    );
  }, [collections, catFilter, rarityFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Minha Coleção</h1>
          <p className="text-sm text-zinc-400">
            Desbloqueie fichas históricas utilizando sua experiência acumulada. Disponível:{' '}
            <strong className="font-mono-tabular text-amber-400">{profile.xp.toLocaleString('pt-BR')} XP</strong>.
          </p>
        </div>
        <div className="font-mono-tabular text-sm text-zinc-300">
          {profile.unlockedCollectionIds.length} / {collections.length} instrumentos desbloqueados
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {notice}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                catFilter === c ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <select
          aria-label="Filtrar por raridade"
          value={rarityFilter}
          onChange={(e) => setRarityFilter(e.target.value as 'Todas' | CollectionRarity)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white"
        >
          {RARITIES.map((r) => (
            <option key={r} value={r}>
              Raridade: {r}
            </option>
          ))}
        </select>
      </div>

      {/* Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const unlocked = profile.unlockedCollectionIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                unlocked
                  ? 'border-amber-500/40 bg-zinc-900/80'
                  : 'border-zinc-800 bg-zinc-950/80'
              }`}
            >
              <div>
                <div className="aspect-[16/10] overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
                  {item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={`${item.brand} ${item.model}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-950 p-4 text-center">
                      <Layers className="h-8 w-8 text-amber-400/70" />
                      <span className="mt-2 font-display text-lg font-bold tracking-wide text-zinc-200 uppercase">
                        {item.brand}
                      </span>
                      <span className="text-[11px] text-zinc-500">{item.decade}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
                  <span className="font-medium text-amber-400">{item.rarity}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.decade}</span>
                </div>

                <h3 className="mt-1 text-base font-semibold text-white">
                  {item.brand} {item.model}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  {item.wood} · {item.finish}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-xs font-medium text-zinc-300 hover:text-amber-400"
                >
                  Ver ficha completa
                </button>
                {unlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                    <Check className="h-3.5 w-3.5" /> Desbloqueada
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const res = unlockCollectionItem(item);
                      setNotice(res.message);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    {profile.xp >= item.xpCost ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {item.xpCost} XP
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-amber-400">
                  {selected.category} · {selected.rarity} · {selected.decade}
                </div>
                <h2 className="mt-1 font-display text-3xl font-bold text-white uppercase">
                  {selected.brand} {selected.model}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
              >
                Fechar
              </button>
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-zinc-500">Madeira / Material:</span>
                <div className="mt-0.5 font-medium text-zinc-200">{selected.wood}</div>
              </div>
              <div>
                <span className="text-zinc-500">Acabamento:</span>
                <div className="mt-0.5 font-medium text-zinc-200">{selected.finish}</div>
              </div>
              <div className="sm:col-span-2">
                <span className="text-zinc-500">Construção:</span>
                <div className="mt-0.5 font-medium text-zinc-200">{selected.construction}</div>
              </div>
              <div className="sm:col-span-2">
                <span className="text-zinc-500">Perfil Sonoro:</span>
                <div className="mt-0.5 font-medium text-zinc-200">{selected.soundProfile}</div>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-300">
              <div>
                <h3 className="text-xs font-semibold text-amber-400 uppercase">História</h3>
                <p className="mt-1">{selected.history}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-amber-400 uppercase">Curiosidade Técnica</h3>
                <p className="mt-1">{selected.trivia}</p>
              </div>
            </div>

            {selected.catalogProductId && (
              <div className="mt-5 border-t border-zinc-800 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setActiveSection('catalog');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ver exemplar disponível no Catálogo JM Drums
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
