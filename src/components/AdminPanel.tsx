import React, {useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {DRUM_PIECES} from '../data/seedData';
import type {
  Campaign,
  CatalogProduct,
  Championship,
  CollectionItem,
  Coupon,
  DrumPieceId,
  GuessDrumQuestion,
  ProductCategory,
  QuizCategory,
  QuizDifficulty,
  QuizQuestion,
} from '../types/domain';

type AdminTab =
  | 'dashboard'
  | 'company'
  | 'products'
  | 'collections'
  | 'quiz'
  | 'guess'
  | 'samples'
  | 'championships'
  | 'campaigns'
  | 'backup';

export const AdminPanel: React.FC = () => {
  const {
    adminToken,
    setAdminToken,
    serverHealth,
    settings,
    products,
    collections,
    quizQuestions,
    guessQuestions,
    championships,
    campaigns,
    coupons,
    rankings,
    refreshServerData,
    saveLocalContentOverride,
  } = useApp();

  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [statusMessage, setStatusMessage] = useState<{text: string; kind: 'ok' | 'warn' | 'err'} | null>(null);
  const [auditLogs, setAuditLogs] = useState<Array<{id: string; action: string; summary: string; createdAt: string}>>([]);
  const [confirmDelete, setConfirmDelete] = useState<{label: string; onConfirm: () => Promise<void>} | null>(null);

  // Forms state
  const [companyDraft, setCompanyDraft] = useState(settings);
  const [feedUrl, setFeedUrl] = useState('');
  const [newProduct, setNewProduct] = useState<Partial<CatalogProduct>>({
    category: 'Baterias acústicas',
    condition: 'Seminovo',
    availability: 'Disponível',
    featured: true,
    imageUrls: [],
  });
  const [newCollection, setNewCollection] = useState<Partial<CollectionItem>>({
    category: 'Vintage',
    rarity: 'Rara',
    xpCost: 500,
  });
  const [newQuiz, setNewQuiz] = useState<Partial<QuizQuestion>>({
    category: 'História das baterias',
    difficulty: 'Médio',
    options: ['', '', '', ''],
    correctIndex: 0,
  });
  const [newGuess, setNewGuess] = useState<Partial<GuessDrumQuestion>>({
    difficulty: 'Médio',
    imageFocus: 'Kit Completo',
    options: ['', '', '', ''],
    correctIndex: 0,
  });
  const [newChamp, setNewChamp] = useState<Partial<Championship>>({
    style: 'Rock',
    difficulty: 'Intermediário',
    challengeScope: 'Semanal',
    status: 'Ativo',
    prizeAuthorized: false,
  });
  const [newCampaign, setNewCampaign] = useState<Partial<Campaign>>({active: true});
  const [newCoupon, setNewCoupon] = useState<Partial<Coupon>>({active: true});

  const dbConnected = Boolean(serverHealth?.dbConfigured);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password}),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Falha na autenticação.');
      } else {
        setAdminToken(data.token);
        setPassword('');
        void loadAdminStatus(data.token);
      }
    } catch {
      setAuthError('Servidor indisponível para autenticação administrativa.');
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAdminStatus = async (token = adminToken) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/status', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        setAdminToken(null);
        setStatusMessage({text: 'Sessão administrativa expirada. Faça login novamente.', kind: 'err'});
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      }
    } catch {
      // ignore
    }
  };

  const authFetch = async (url: string, options: RequestInit = {}) => {
    if (!adminToken) throw new Error('Sessão expirada');
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      setAdminToken(null);
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    return res;
  };

  const readFileAsDataUrl = (file: File, maxBytes: number): Promise<string> =>
    new Promise((resolve, reject) => {
      if (file.size > maxBytes) {
        reject(new Error(`Arquivo excede o limite de ${(maxBytes / 1024 / 1024).toFixed(1)} MB.`));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha na leitura do arquivo.'));
      reader.readAsDataURL(file);
    });

  const handleSaveCompany = async () => {
    try {
      if (dbConnected) {
        const res = await authFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify(companyDraft),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        await refreshServerData();
        setStatusMessage({text: 'Configurações salvas no servidor com sucesso.', kind: 'ok'});
      } else {
        saveLocalContentOverride({settings: companyDraft});
        setStatusMessage({
          text: 'Banco de dados não conectado: alterações salvas apenas localmente neste navegador.',
          kind: 'warn',
        });
      }
    } catch (err) {
      setStatusMessage({text: err instanceof Error ? err.message : 'Erro ao salvar.', kind: 'err'});
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.brand || !newProduct.model || !newProduct.description) return;
    const item: CatalogProduct = {
      id: `prod-${Date.now()}`,
      category: (newProduct.category as ProductCategory) || 'Baterias acústicas',
      brand: newProduct.brand,
      model: newProduct.model,
      description: newProduct.description,
      specs: newProduct.specs || '',
      price: typeof newProduct.price === 'number' && !Number.isNaN(newProduct.price) ? newProduct.price : undefined,
      priceLabel: newProduct.priceLabel,
      condition: newProduct.condition || 'Seminovo',
      availability: newProduct.availability || 'Disponível',
      commercialUrl: newProduct.commercialUrl,
      whatsappNumber: newProduct.whatsappNumber,
      imageUrls: newProduct.imageUrls || [],
      featured: Boolean(newProduct.featured),
    };
    try {
      if (dbConnected) {
        const res = await authFetch('/api/admin/products', {method: 'POST', body: JSON.stringify(item)});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        await refreshServerData();
        setStatusMessage({text: 'Produto publicado no banco de dados do servidor.', kind: 'ok'});
      } else {
        saveLocalContentOverride({products: [item, ...products]});
        setStatusMessage({text: 'Produto salvo apenas localmente (banco externo não configurado).', kind: 'warn'});
      }
      setNewProduct({category: 'Baterias acústicas', condition: 'Seminovo', availability: 'Disponível', featured: true, imageUrls: []});
    } catch (err) {
      setStatusMessage({text: err instanceof Error ? err.message : 'Erro ao salvar produto.', kind: 'err'});
    }
  };

  const handleImportFeed = async () => {
    if (!feedUrl.trim()) return;
    try {
      const res = await authFetch('/api/admin/import-feed', {
        method: 'POST',
        body: JSON.stringify({url: feedUrl.trim()}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.savedToServer) {
        await refreshServerData();
        setStatusMessage({text: `${data.importedCount} produto(s) importado(s) e salvo(s) no servidor.`, kind: 'ok'});
      } else {
        saveLocalContentOverride({products: [...(data.products || []), ...products]});
        setStatusMessage({
          text: `${data.importedCount} produto(s) validado(s) e importado(s) apenas localmente.`,
          kind: 'warn',
        });
      }
      setFeedUrl('');
    } catch (err) {
      setStatusMessage({text: err instanceof Error ? err.message : 'Erro ao importar feed.', kind: 'err'});
    }
  };

  const saveJsonContent = async <T extends {id: string}>(
    table: string,
    item: T,
    localKey: 'collections' | 'quizQuestions' | 'guessQuestions' | 'campaigns' | 'coupons',
    currentList: T[],
  ) => {
    try {
      if (dbConnected) {
        const res = await authFetch(`/api/admin/content/${table}`, {method: 'POST', body: JSON.stringify(item)});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        await refreshServerData();
        setStatusMessage({text: 'Registro salvo no banco de dados do servidor.', kind: 'ok'});
      } else {
        saveLocalContentOverride({[localKey]: [item, ...currentList]});
        setStatusMessage({text: 'Registro salvo apenas localmente (sem banco externo conectado).', kind: 'warn'});
      }
    } catch (err) {
      setStatusMessage({text: err instanceof Error ? err.message : 'Erro ao salvar.', kind: 'err'});
    }
  };

  const deleteJsonContent = async (
    table: string,
    id: string,
    localKey: 'collections' | 'quizQuestions' | 'guessQuestions' | 'campaigns' | 'coupons',
    currentList: Array<{id: string}>,
  ) => {
    try {
      if (dbConnected) {
        const res = await authFetch(`/api/admin/content/${table}/${id}`, {method: 'DELETE'});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        await refreshServerData();
        setStatusMessage({text: 'Registro removido do servidor.', kind: 'ok'});
      } else {
        saveLocalContentOverride({[localKey]: currentList.filter((i) => i.id !== id)});
        setStatusMessage({text: 'Registro removido localmente.', kind: 'warn'});
      }
    } catch (err) {
      setStatusMessage({text: err instanceof Error ? err.message : 'Erro ao excluir.', kind: 'err'});
    }
  };

  // Unauthenticated / Locked State
  if (!adminToken) {
    const adminConfigured = serverHealth?.adminConfigured;
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-white uppercase">Painel Administrativo</h1>
              <p className="text-xs text-zinc-400">Acesso restrito e validado no servidor</p>
            </div>
          </div>

          {adminConfigured === false ? (
            <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
              <strong>Painel bloqueado por segurança:</strong> nenhuma credencial administrativa foi configurada no
              servidor. Defina <code className="text-white">ADMIN_PASSWORD</code> ou{' '}
              <code className="text-white">ADMIN_PASSWORD_HASH</code> nas variáveis de ambiente do servidor (AI Studio
              Secrets ou Netlify) para habilitar a autenticação.
            </div>
          ) : (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Senha Administrativa</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite a senha do servidor"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              {authError && <div className="text-xs text-red-400">{authError}</div>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                {authLoading ? 'Verificando...' : 'Entrar no Painel'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-400">
            <Shield className="h-4 w-4" />
            <span>Sessão Administrativa Autenticada</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Painel Administrativo JM Drums</h1>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              dbConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            {dbConnected ? 'Banco Persistente Conectado' : 'Modo Local (Sem Banco Externo)'}
          </span>
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
            statusMessage.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : statusMessage.kind === 'warn'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMessage.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {statusMessage.text}
          </span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-zinc-300 hover:text-white">
            Fechar
          </button>
        </div>
      )}

      {/* Admin Module Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2">
        {(
          [
            ['dashboard', 'Dashboard & Servidor'],
            ['company', 'Empresa, Logo & Showroom'],
            ['products', 'Produtos & Feed JSON'],
            ['collections', 'Coleções'],
            ['quiz', 'Quiz'],
            ['guess', 'Adivinhe a Bateria'],
            ['samples', 'Samples de Áudio'],
            ['championships', 'Campeonatos & Rankings'],
            ['campaigns', 'Campanhas & Cupons'],
            ['backup', 'Backup & Exportação'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              activeTab === id ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="text-xs text-zinc-400">Produtos no Catálogo</div>
              <div className="font-mono-tabular mt-1 text-2xl font-bold text-white">{products.length}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="text-xs text-zinc-400">Perguntas Quiz / Adivinhe</div>
              <div className="font-mono-tabular mt-1 text-2xl font-bold text-white">
                {quizQuestions.length} / {guessQuestions.length}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="text-xs text-zinc-400">Campeonatos / Rankings</div>
              <div className="font-mono-tabular mt-1 text-2xl font-bold text-white">
                {championships.length} / {rankings.length}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="text-xs text-zinc-400">Status do Servidor</div>
              <div className="mt-1 text-sm font-semibold text-emerald-400">
                {serverHealth?.ok ? 'Operacional' : 'Indisponível'}
              </div>
              <div className="font-mono-tabular text-[11px] text-zinc-500">{serverHealth?.environment || '—'}</div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Registro de Auditoria Administrativa</h2>
              <button
                type="button"
                onClick={() => void loadAdminStatus()}
                className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Atualizar
              </button>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-zinc-400">Nenhuma operação registrada nesta sessão.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {auditLogs.slice(0, 15).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2"
                  >
                    <span className="text-zinc-200">
                      <strong className="text-amber-400">{log.action}</strong> · {log.summary}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-zinc-500">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'company' && (
        <div className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="text-base font-semibold text-white">Identidade Visual, Logomarca Oficial e Showroom</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome da Empresa</label>
              <input
                type="text"
                value={companyDraft.companyName}
                onChange={(e) => setCompanyDraft({...companyDraft, companyName: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Slogan</label>
              <input
                type="text"
                value={companyDraft.slogan}
                onChange={(e) => setCompanyDraft({...companyDraft, slogan: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-zinc-400">
                Logomarca Oficial (PNG, SVG ou WebP — preservada integralmente sem redesenho)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await readFileAsDataUrl(file, 1_500_000);
                      setCompanyDraft({...companyDraft, logoUrl: dataUrl});
                    } catch (err) {
                      setStatusMessage({text: err instanceof Error ? err.message : 'Erro', kind: 'err'});
                    }
                  }}
                  className="text-xs text-zinc-300"
                />
                {companyDraft.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setCompanyDraft({...companyDraft, logoUrl: undefined})}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Remover logomarca
                  </button>
                )}
              </div>
              {companyDraft.logoUrl && (
                <img
                  src={companyDraft.logoUrl}
                  alt="Pré-visualização da logomarca oficial"
                  className="mt-3 max-h-16 rounded border border-zinc-800 bg-zinc-950 p-2"
                />
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-zinc-400">Apresentação da Empresa</label>
              <textarea
                rows={3}
                value={companyDraft.showroomIntro}
                onChange={(e) => setCompanyDraft({...companyDraft, showroomIntro: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">Endereço Completo</label>
              <input
                type="text"
                value={companyDraft.address || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, address: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Horários de Funcionamento</label>
              <input
                type="text"
                value={companyDraft.hours || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, hours: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">WhatsApp Comercial (com DDI/DDD)</label>
              <input
                type="text"
                value={companyDraft.whatsapp || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, whatsapp: e.target.value})}
                placeholder="Ex.: 5511999999999"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Instagram</label>
              <input
                type="text"
                value={companyDraft.instagram || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, instagram: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Link Google Maps</label>
              <input
                type="url"
                value={companyDraft.googleMapsUrl || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, googleMapsUrl: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Link Catálogo Externo / Visita 360°</label>
              <input
                type="url"
                value={companyDraft.externalCatalogUrl || ''}
                onChange={(e) => setCompanyDraft({...companyDraft, externalCatalogUrl: e.target.value})}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSaveCompany()}
            className="rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Salvar Configurações
          </button>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          {/* JSON Feed Import */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-sm font-semibold text-white">Importação Segura de Catálogo via Feed JSON</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Informe uma URL HTTPS pública retornando JSON válido. Páginas HTML e endereços internos são bloqueados.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="url"
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                placeholder="https://exemplo.com/catalogo-jm-drums.json"
                className="flex-1 min-w-[240px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
              <button
                type="button"
                onClick={() => void handleImportFeed()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
              >
                <Upload className="h-3.5 w-3.5" />
                Importar Feed
              </button>
            </div>
          </div>

          {/* Add Product Form */}
          <form onSubmit={handleCreateProduct} className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-sm font-semibold text-white">Cadastrar Produto</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Marca (ex.: Ludwig)"
                value={newProduct.brand || ''}
                onChange={(e) => setNewProduct({...newProduct, brand: e.target.value})}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Modelo (ex.: Supraphonic 14x5)"
                value={newProduct.model || ''}
                onChange={(e) => setNewProduct({...newProduct, model: e.target.value})}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={newProduct.category}
                onChange={(e) => setNewProduct({...newProduct, category: e.target.value as ProductCategory})}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                {[
                  'Baterias acústicas',
                  'Baterias eletrônicas',
                  'Caixas',
                  'Pratos',
                  'Ferragens',
                  'Peles',
                  'Acessórios',
                  'Baterias vintage e raridades',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Preço (opcional)"
                value={newProduct.price ?? ''}
                onChange={(e) =>
                  setNewProduct({...newProduct, price: e.target.value ? Number(e.target.value) : undefined})
                }
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={newProduct.condition}
                onChange={(e) => setNewProduct({...newProduct, condition: e.target.value as CatalogProduct['condition']})}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="Novo">Novo</option>
                <option value="Seminovo">Seminovo</option>
                <option value="Vintage / Colecionador">Vintage / Colecionador</option>
              </select>
              <select
                value={newProduct.availability}
                onChange={(e) =>
                  setNewProduct({...newProduct, availability: e.target.value as CatalogProduct['availability']})
                }
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="Disponível">Disponível</option>
                <option value="Sob Consulta">Sob Consulta</option>
                <option value="Vendido / Reservado">Vendido / Reservado</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Descrição real do instrumento"
              value={newProduct.description || ''}
              onChange={(e) => setNewProduct({...newProduct, description: e.target.value})}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await readFileAsDataUrl(file, 1_500_000);
                    setNewProduct({...newProduct, imageUrls: [url]});
                  } catch (err) {
                    setStatusMessage({text: err instanceof Error ? err.message : 'Erro', kind: 'err'});
                  }
                }}
                className="text-xs text-zinc-300"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                Salvar Produto
              </button>
            </div>
          </form>

          {/* Existing Products List */}
          <div className="space-y-2">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs"
              >
                <div>
                  <strong className="text-white">
                    {p.brand} {p.model}
                  </strong>{' '}
                  <span className="text-zinc-400">
                    · {p.category} · {p.availability}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      label: `Excluir ${p.brand} ${p.model}?`,
                      onConfirm: async () => {
                        if (dbConnected) {
                          await authFetch(`/api/admin/products/${p.id}`, {method: 'DELETE'});
                          await refreshServerData();
                        } else {
                          saveLocalContentOverride({products: products.filter((x) => x.id !== p.id)});
                        }
                      },
                    })
                  }
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'collections' && (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Gerenciar Fichas da Coleção Virtual ({collections.length})</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Marca"
              value={newCollection.brand || ''}
              onChange={(e) => setNewCollection({...newCollection, brand: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Modelo"
              value={newCollection.model || ''}
              onChange={(e) => setNewCollection({...newCollection, model: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Década (ex.: Anos 1970)"
              value={newCollection.decade || ''}
              onChange={(e) => setNewCollection({...newCollection, decade: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!newCollection.brand || !newCollection.model) return;
              const item: CollectionItem = {
                id: `col-${Date.now()}`,
                brand: newCollection.brand,
                model: newCollection.model,
                decade: newCollection.decade || 'Clássica',
                category: newCollection.category || 'Vintage',
                rarity: newCollection.rarity || 'Rara',
                finish: newCollection.finish || 'Original',
                wood: newCollection.wood || 'Maple / Birch',
                construction: newCollection.construction || 'Casco tradicional',
                soundProfile: newCollection.soundProfile || 'Timbre equilibrado',
                history: newCollection.history || 'Cadastrada pela curadoria JM DRUMS ABC.',
                trivia: newCollection.trivia || 'Instrumento histórico de catálogo.',
                xpCost: Number(newCollection.xpCost || 500),
              };
              void saveJsonContent('collections', item, 'collections', collections);
              setNewCollection({category: 'Vintage', rarity: 'Rara', xpCost: 500});
            }}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Adicionar à Coleção
          </button>
          <div className="space-y-2 pt-2">
            {collections.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="text-zinc-200">
                  {c.brand} {c.model} · {c.rarity} ({c.xpCost} XP)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      label: `Remover ficha ${c.brand} ${c.model}?`,
                      onConfirm: () => deleteJsonContent('collections', c.id, 'collections', collections),
                    })
                  }
                  className="text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'quiz' && (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Banco de Perguntas do Quiz ({quizQuestions.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={newQuiz.category}
              onChange={(e) => setNewQuiz({...newQuiz, category: e.target.value as QuizCategory})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              {[
                'História das baterias',
                'Baterias vintage',
                'Grandes bateristas',
                'Afinação',
                'Tipos de madeira',
                'Peles',
                'Pratos',
                'Ferragens',
                'Técnicas de bateria',
                'Manutenção e conservação',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={newQuiz.difficulty}
              onChange={(e) => setNewQuiz({...newQuiz, difficulty: e.target.value as QuizDifficulty})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              <option value="Fácil">Fácil</option>
              <option value="Médio">Médio</option>
              <option value="Difícil">Difícil</option>
            </select>
          </div>
          <input
            type="text"
            placeholder="Enunciado da pergunta"
            value={newQuiz.question || ''}
            onChange={(e) => setNewQuiz({...newQuiz, question: e.target.value})}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <input
                key={idx}
                type="text"
                placeholder={`Alternativa ${idx + 1}${idx === 0 ? ' (Correta por padrão)' : ''}`}
                value={newQuiz.options?.[idx] || ''}
                onChange={(e) => {
                  const opts = [...(newQuiz.options || ['', '', '', ''])] as [string, string, string, string];
                  opts[idx] = e.target.value;
                  setNewQuiz({...newQuiz, options: opts});
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            ))}
          </div>
          <input
            type="text"
            placeholder="Explicação educativa após a resposta"
            value={newQuiz.explanation || ''}
            onChange={(e) => setNewQuiz({...newQuiz, explanation: e.target.value})}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newQuiz.question || !newQuiz.options?.[0] || !newQuiz.explanation) return;
              const q: QuizQuestion = {
                id: `q-${Date.now()}`,
                category: (newQuiz.category as QuizCategory) || 'História das baterias',
                difficulty: (newQuiz.difficulty as QuizDifficulty) || 'Médio',
                question: newQuiz.question,
                options: newQuiz.options as [string, string, string, string],
                correctIndex: Number(newQuiz.correctIndex || 0),
                explanation: newQuiz.explanation,
              };
              void saveJsonContent('quiz_questions', q, 'quizQuestions', quizQuestions);
              setNewQuiz({category: 'História das baterias', difficulty: 'Médio', options: ['', '', '', ''], correctIndex: 0});
            }}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Cadastrar Pergunta
          </button>

          <div className="space-y-2 pt-2">
            {quizQuestions.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="truncate text-zinc-200">
                  [{q.category}] {q.question}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      label: 'Excluir pergunta do quiz?',
                      onConfirm: () => deleteJsonContent('quiz_questions', q.id, 'quizQuestions', quizQuestions),
                    })
                  }
                  className="text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'guess' && (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Perguntas de Adivinhe a Bateria ({guessQuestions.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Marca"
              value={newGuess.brand || ''}
              onChange={(e) => setNewGuess({...newGuess, brand: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Modelo"
              value={newGuess.model || ''}
              onChange={(e) => setNewGuess({...newGuess, model: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Enunciado da pergunta"
              value={newGuess.question || ''}
              onChange={(e) => setNewGuess({...newGuess, question: e.target.value})}
              className="sm:col-span-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await readFileAsDataUrl(file, 1_500_000);
                setNewGuess({...newGuess, imageUrl: url});
              }}
              className="text-xs text-zinc-300"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!newGuess.brand || !newGuess.model || !newGuess.question) return;
              const g: GuessDrumQuestion = {
                id: `g-${Date.now()}`,
                brand: newGuess.brand,
                model: newGuess.model,
                decade: newGuess.decade || 'Clássica',
                finish: newGuess.finish || 'Original',
                wood: newGuess.wood || 'Não especificado',
                construction: newGuess.construction || 'Original de fábrica',
                hardwareNotes: newGuess.hardwareNotes || 'Ferragem original',
                imageUrl: newGuess.imageUrl,
                imageFocus: newGuess.imageFocus || 'Kit Completo',
                question: newGuess.question,
                options: [
                  `${newGuess.brand} ${newGuess.model}`,
                  'Pearl Export',
                  'Tama Imperialstar',
                  'Mapex Mars',
                ],
                correctIndex: 0,
                explanation: newGuess.explanation || `${newGuess.brand} ${newGuess.model} cadastrada pela JM DRUMS ABC.`,
                difficulty: newGuess.difficulty || 'Médio',
              };
              void saveJsonContent('guess_questions', g, 'guessQuestions', guessQuestions);
              setNewGuess({difficulty: 'Médio', imageFocus: 'Kit Completo'});
            }}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Cadastrar Identificação
          </button>

          <div className="space-y-2 pt-2">
            {guessQuestions.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="text-zinc-200">
                  {g.brand} {g.model} ({g.imageFocus})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      label: `Excluir ${g.brand} ${g.model}?`,
                      onConfirm: () => deleteJsonContent('guess_questions', g.id, 'guessQuestions', guessQuestions),
                    })
                  }
                  className="text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'samples' && (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Samples Reais de Bateria (WAV / MP3 / OGG)</h2>
          <p className="text-xs text-zinc-400">
            Envie gravações reais por peça. Na ausência de arquivo, o motor utiliza síntese Web Audio automática.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {DRUM_PIECES.map((piece) => {
              const hasCustom = Boolean(companyDraft.customSamples?.[piece.id]);
              return (
                <div key={piece.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <strong className="text-white">{piece.label}</strong>
                    <span className={hasCustom ? 'text-emerald-400' : 'text-zinc-500'}>
                      {hasCustom ? 'Sample ativo' : 'Síntese padrão'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="audio/wav,audio/mpeg,audio/ogg,audio/webm"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await readFileAsDataUrl(file, 3_000_000);
                        const nextSamples: Partial<Record<DrumPieceId, string>> = {
                          ...companyDraft.customSamples,
                          [piece.id]: dataUrl,
                        };
                        setCompanyDraft({...companyDraft, customSamples: nextSamples});
                      } catch (err) {
                        setStatusMessage({text: err instanceof Error ? err.message : 'Erro', kind: 'err'});
                      }
                    }}
                    className="mt-2 w-full text-[11px] text-zinc-300"
                  />
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void handleSaveCompany()}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Aplicar Samples
          </button>
        </div>
      )}

      {activeTab === 'championships' && (
        <div className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Campeonatos Oficiais e Moderação de Rankings</h2>
          {!dbConnected && (
            <p className="text-xs text-amber-300">
              Conecte o banco PostgreSQL / Supabase para publicar campeonatos oficiais e moderar resultados online.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Nome do campeonato"
              value={newChamp.name || ''}
              onChange={(e) => setNewChamp({...newChamp, name: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Critério de classificação"
              value={newChamp.scoringCriteria || ''}
              onChange={(e) => setNewChamp({...newChamp, scoringCriteria: e.target.value})}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={Boolean(newChamp.prizeAuthorized)}
                onChange={(e) => setNewChamp({...newChamp, prizeAuthorized: e.target.checked})}
                className="accent-amber-500"
              />
              Autorizar exibição de premiação comercial
            </label>
            {newChamp.prizeAuthorized && (
              <input
                type="text"
                placeholder="Descrição da premiação autorizada"
                value={newChamp.prizeDescription || ''}
                onChange={(e) => setNewChamp({...newChamp, prizeDescription: e.target.value})}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            )}
          </div>
          <button
            type="button"
            disabled={!dbConnected}
            onClick={async () => {
              if (!newChamp.name) return;
              const now = new Date();
              const end = new Date(now.getTime() + 7 * 86400_000);
              await authFetch('/api/admin/championships', {
                method: 'POST',
                body: JSON.stringify({
                  id: `champ-${Date.now()}`,
                  name: newChamp.name,
                  description: newChamp.description || 'Competição oficial JM DRUMS CHALLENGE.',
                  rules: newChamp.rules || 'Pontuação validada pelo servidor em sessão única.',
                  startsAt: now.toISOString(),
                  endsAt: end.toISOString(),
                  style: newChamp.style || 'Rock',
                  difficulty: newChamp.difficulty || 'Intermediário',
                  challengeScope: newChamp.challengeScope || 'Semanal',
                  scoringCriteria: newChamp.scoringCriteria || 'Maior pontuação com maior precisão.',
                  prizeAuthorized: Boolean(newChamp.prizeAuthorized),
                  prizeDescription: newChamp.prizeDescription,
                  status: 'Ativo',
                }),
              });
              await refreshServerData();
              setStatusMessage({text: 'Campeonato oficial criado no servidor.', kind: 'ok'});
            }}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-40"
          >
            Publicar Campeonato
          </button>
        </div>
      )}

      {activeTab === 'campaigns' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-sm font-semibold text-white">Nova Campanha Comercial</h2>
            <input
              type="text"
              placeholder="Título da campanha"
              value={newCampaign.title || ''}
              onChange={(e) => setNewCampaign({...newCampaign, title: e.target.value})}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              placeholder="Descrição da campanha"
              value={newCampaign.description || ''}
              onChange={(e) => setNewCampaign({...newCampaign, description: e.target.value})}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCampaign.title || !newCampaign.description) return;
                void saveJsonContent(
                  'campaigns',
                  {
                    id: `camp-${Date.now()}`,
                    title: newCampaign.title,
                    description: newCampaign.description,
                    ctaLabel: 'Ver no Catálogo',
                    ctaTarget: 'catalog',
                    active: true,
                  },
                  'campaigns',
                  campaigns,
                );
                setNewCampaign({active: true});
              }}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              Publicar Campanha
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-sm font-semibold text-white">Novo Cupom Promocional</h2>
            <input
              type="text"
              placeholder="Código do cupom (ex.: JMDRUMS10)"
              value={newCoupon.code || ''}
              onChange={(e) => setNewCoupon({...newCoupon, code: e.target.value.toUpperCase()})}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Desconto (ex.: Condição especial no showroom)"
              value={newCoupon.discountText || ''}
              onChange={(e) => setNewCoupon({...newCoupon, discountText: e.target.value})}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCoupon.code || !newCoupon.discountText) return;
                void saveJsonContent(
                  'coupons',
                  {
                    id: `cup-${Date.now()}`,
                    code: newCoupon.code,
                    description: newCoupon.description || 'Válido mediante consulta na JM DRUMS ABC.',
                    discountText: newCoupon.discountText,
                    active: true,
                  },
                  'coupons',
                  coupons,
                );
                setNewCoupon({active: true});
              }}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              Criar Cupom
            </button>
          </div>
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-semibold text-white">Backup Completo de Conteúdo</h2>
          <p className="text-xs text-zinc-400">
            Exporte todas as configurações, produtos, coleções, perguntas, campanhas e cupons em arquivo JSON.
          </p>
          <button
            type="button"
            onClick={() => {
              const payload = {
                exportedAt: new Date().toISOString(),
                settings,
                products,
                collections,
                quizQuestions,
                guessQuestions,
                campaigns,
                coupons,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `jm-drums-backup-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950"
          >
            <Download className="h-4 w-4" />
            Baixar Backup JSON
          </button>
        </div>
      )}

      {/* Confirmation Modal for Destructive Operations */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <h3 className="text-sm font-semibold text-white">Confirmar exclusão</h3>
            <p className="mt-2 text-xs text-zinc-300">{confirmDelete.label}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await confirmDelete.onConfirm();
                  setConfirmDelete(null);
                }}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Excluir definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
