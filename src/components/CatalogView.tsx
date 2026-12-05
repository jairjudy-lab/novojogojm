import React, {useMemo, useState} from 'react';
import {ExternalLink, MessageCircle, Search, ShoppingBag, Tag} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {CatalogProduct, ProductCategory} from '../types/domain';

const PRODUCT_CATEGORIES: Array<'Todos' | ProductCategory> = [
  'Todos',
  'Baterias acústicas',
  'Baterias eletrônicas',
  'Caixas',
  'Pratos',
  'Ferragens',
  'Peles',
  'Acessórios',
  'Baterias vintage e raridades',
];

function buildWhatsAppUrl(phone: string | undefined, product: CatalogProduct): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const text = encodeURIComponent(
    `Olá JM DRUMS ABC! Tenho interesse no instrumento: ${product.brand} ${product.model} (${product.condition}).`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export const CatalogView: React.FC = () => {
  const {products, coupons, settings, setActiveSection} = useApp();
  const [category, setCategory] = useState<'Todos' | ProductCategory>('Todos');
  const [search, setSearch] = useState('');
  const [onlyFeatured, setOnlyFeatured] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'Todos' && p.category !== category) return false;
      if (onlyFeatured && !p.featured) return false;
      if (q && !`${p.brand} ${p.model} ${p.description} ${p.specs}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, category, search, onlyFeatured]);

  const activeCoupons = coupons.filter((c) => c.active);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Catálogo {settings.companyName}</h1>
          <p className="text-sm text-zinc-400">
            Baterias acústicas, eletrônicas, caixas, pratos, ferragens, peles e raridades selecionadas.
          </p>
        </div>
        {settings.externalCatalogUrl && (
          <a
            href={settings.externalCatalogUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-amber-400 hover:border-amber-500"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Catálogo Oficial Completo
          </a>
        )}
      </div>

      {/* Active Coupons */}
      {activeCoupons.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeCoupons.map((cp) => (
            <div key={cp.id} className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Tag className="h-3.5 w-3.5" />
                  <span>{cp.code}</span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-300">{cp.description}</p>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-white">{cp.discountText}</span>
            </div>
          ))}
        </div>
      )}

      {/* Search & Category Filters */}
      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar marca, modelo ou especificação..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 pr-3 pl-9 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={onlyFeatured}
              onChange={(e) => setOnlyFeatured(e.target.checked)}
              className="accent-amber-500"
            />
            Apenas destaques
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRODUCT_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                category === c ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid or Honest Empty State */}
      {products.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-zinc-500" />
          <h2 className="mt-3 text-base font-semibold text-white">
            Nenhum produto publicado no catálogo local ainda
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-zinc-400">
            Para preservar a veracidade de preços, estoque e fotografias reais, o catálogo exibe apenas produtos
            cadastrados oficialmente pela JM DRUMS ABC ou importados via feed JSON no Painel Administrativo.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveSection('showroom')}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              Conhecer Showroom JM Drums
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('admin')}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200"
            >
              Cadastrar produtos no Admin
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-400">
          Nenhum produto encontrado para o filtro aplicado.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => {
            const waUrl = buildWhatsAppUrl(product.whatsappNumber || settings.whatsapp, product);
            return (
              <article
                key={product.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/75"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden bg-zinc-950">
                    {product.imageUrls[0] ? (
                      <img
                        src={product.imageUrls[0]}
                        alt={`${product.brand} ${product.model}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                        <ShoppingBag className="h-8 w-8 text-zinc-600" />
                        <span className="mt-2 text-xs text-zinc-500">Sem foto cadastrada</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400">{product.availability}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-white">
                      {product.brand} {product.model}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{product.description}</p>
                    {product.specs && (
                      <p className="mt-2 text-[11px] text-zinc-500">Especificações: {product.specs}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-zinc-800 px-5 py-3.5">
                  <div className="font-mono-tabular text-sm font-semibold text-white">
                    {typeof product.price === 'number'
                      ? product.price.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})
                      : product.priceLabel || 'Sob consulta'}
                  </div>
                  <div className="flex items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    {product.commercialUrl && (
                      <a
                        href={product.commercialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Ver
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
