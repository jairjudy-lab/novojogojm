import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import type {
  Campaign,
  CatalogProduct,
  ChallengeDef,
  Championship,
  CollectionItem,
  CompanySettings,
  Coupon,
  GuessDrumQuestion,
  QuizQuestion,
  RankingEntry,
} from '../src/types/domain.ts';
import {
  DAILY_WEEKLY_CHALLENGES,
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_COLLECTION_ITEMS,
  INITIAL_GUESS_QUESTIONS,
  INITIAL_QUIZ_QUESTIONS,
} from '../src/data/seedData.ts';

export interface GameSessionRecord {
  id: string;
  playerId: string;
  mode: string;
  chartId: string;
  difficulty: string;
  style: string;
  championshipId?: string;
  maxTheoreticalScore: number;
  startedAt: string;
  expiresAt: string;
  usedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  actor: string;
  createdAt: string;
}

const memorySessions = new Map<string, GameSessionRecord>();
const memoryRateLimits = new Map<string, {count: number; windowStartMs: number}>();
const memoryAuditLogs: AuditLogEntry[] = [];

class DataStore {
  private supabase: SupabaseClient | null = null;

  constructor() {
    const url = process.env.SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (url && key) {
      this.supabase = createClient(url, key, {
        auth: {persistSession: false, autoRefreshToken: false},
      });
    }
  }

  public isDbConfigured(): boolean {
    return Boolean(this.supabase);
  }

  public async checkRateLimit(key: string, maxRequests: number, windowMs: number): Promise<boolean> {
    const now = Date.now();
    if (this.supabase) {
      try {
        const {data} = await this.supabase
          .from('rate_limits')
          .select('count, window_start')
          .eq('rate_key', key)
          .maybeSingle();

        if (!data) {
          await this.supabase.from('rate_limits').upsert({
            rate_key: key,
            count: 1,
            window_start: new Date(now).toISOString(),
          });
          return true;
        }
        const winStart = new Date(data.window_start as string).getTime();
        if (now - winStart > windowMs) {
          await this.supabase.from('rate_limits').upsert({
            rate_key: key,
            count: 1,
            window_start: new Date(now).toISOString(),
          });
          return true;
        }
        if ((data.count as number) >= maxRequests) {
          return false;
        }
        await this.supabase
          .from('rate_limits')
          .update({count: (data.count as number) + 1})
          .eq('rate_key', key);
        return true;
      } catch {
        // Fallback to memory limiter if DB rate_limits table unreachable
      }
    }

    const entry = memoryRateLimits.get(key);
    if (!entry || now - entry.windowStartMs > windowMs) {
      memoryRateLimits.set(key, {count: 1, windowStartMs: now});
      return true;
    }
    if (entry.count >= maxRequests) return false;
    entry.count += 1;
    return true;
  }

  public async recordAuditLog(action: string, targetType: string, summary: string, targetId?: string): Promise<void> {
    const entry: AuditLogEntry = {
      id: crypto.randomUUID(),
      action,
      targetType,
      targetId,
      summary,
      actor: 'admin',
      createdAt: new Date().toISOString(),
    };
    memoryAuditLogs.unshift(entry);
    if (memoryAuditLogs.length > 100) memoryAuditLogs.pop();

    if (this.supabase) {
      try {
        await this.supabase.from('admin_audit_logs').insert({
          action,
          target_type: targetType,
          target_id: targetId ?? null,
          summary,
          actor: 'admin',
        });
      } catch {
        // ignore log write errors
      }
    }
  }

  public async getAuditLogs(): Promise<AuditLogEntry[]> {
    if (this.supabase) {
      const {data} = await this.supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', {ascending: false})
        .limit(50);
      if (data) {
        return data.map((row) => ({
          id: String(row.id),
          action: String(row.action),
          targetType: String(row.target_type),
          targetId: row.target_id ? String(row.target_id) : undefined,
          summary: String(row.summary),
          actor: String(row.actor),
          createdAt: String(row.created_at),
        }));
      }
    }
    return memoryAuditLogs;
  }

  public async getSettings(): Promise<CompanySettings> {
    if (this.supabase) {
      const {data} = await this.supabase.from('site_settings').select('payload').eq('id', 'default').maybeSingle();
      if (data?.payload) {
        return {...DEFAULT_COMPANY_SETTINGS, ...(data.payload as Partial<CompanySettings>)};
      }
    }
    return DEFAULT_COMPANY_SETTINGS;
  }

  public async saveSettings(settings: CompanySettings): Promise<{savedToServer: boolean; settings: CompanySettings}> {
    if (!this.supabase) {
      return {savedToServer: false, settings};
    }
    const {error} = await this.supabase.from('site_settings').upsert({
      id: 'default',
      payload: settings,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error('Falha ao salvar configurações no banco de dados.');
    await this.recordAuditLog('UPDATE', 'site_settings', 'Configurações institucionais atualizadas', 'default');
    return {savedToServer: true, settings};
  }

  public async createGameSession(session: GameSessionRecord): Promise<void> {
    memorySessions.set(session.id, session);
    if (memorySessions.size > 500) {
      const firstKey = memorySessions.keys().next().value;
      if (firstKey) memorySessions.delete(firstKey);
    }
    if (this.supabase) {
      await this.supabase.from('game_sessions').insert({
        id: session.id,
        player_id: session.playerId,
        mode: session.mode,
        chart_id: session.chartId,
        difficulty: session.difficulty,
        style: session.style,
        championship_id: session.championshipId ?? null,
        max_theoretical_score: session.maxTheoreticalScore,
        started_at: session.startedAt,
        expires_at: session.expiresAt,
      });
    }
  }

  public async consumeGameSession(sessionId: string): Promise<{ok: true; session: GameSessionRecord} | {ok: false; reason: string}> {
    let session = memorySessions.get(sessionId);
    if (!session && this.supabase) {
      const {data} = await this.supabase.from('game_sessions').select('*').eq('id', sessionId).maybeSingle();
      if (data) {
        session = {
          id: String(data.id),
          playerId: String(data.player_id),
          mode: String(data.mode),
          chartId: String(data.chart_id),
          difficulty: String(data.difficulty),
          style: String(data.style),
          championshipId: data.championship_id ? String(data.championship_id) : undefined,
          maxTheoreticalScore: Number(data.max_theoretical_score),
          startedAt: String(data.started_at),
          expiresAt: String(data.expires_at),
          usedAt: data.used_at ? String(data.used_at) : undefined,
        };
      }
    }

    if (!session) {
      return {ok: false, reason: 'Sessão de jogo não encontrada.'};
    }
    if (session.usedAt) {
      return {ok: false, reason: 'Sessão de jogo já utilizada (reenvio bloqueado).'};
    }
    if (Date.now() > new Date(session.expiresAt).getTime()) {
      return {ok: false, reason: 'Sessão de jogo expirada.'};
    }

    const usedAt = new Date().toISOString();
    session.usedAt = usedAt;
    memorySessions.set(sessionId, session);

    if (this.supabase) {
      await this.supabase.from('game_sessions').update({used_at: usedAt}).eq('id', sessionId).is('used_at', null);
    }

    return {ok: true, session};
  }

  public async listRankings(category?: string, championshipId?: string): Promise<RankingEntry[]> {
    if (!this.supabase) return [];
    let query = this.supabase
      .from('rankings')
      .select('*')
      .eq('validated', true)
      .order('score', {ascending: false})
      .limit(100);
    if (category && category !== 'geral') {
      query = query.eq('category', category);
    }
    if (championshipId) {
      query = query.eq('championship_id', championshipId);
    }
    const {data} = await query;
    return (data || []).map((r) => ({
      id: String(r.id),
      playerId: String(r.player_id),
      nickname: String(r.nickname),
      category: r.category as RankingEntry['category'],
      mode: r.mode ? String(r.mode) : undefined,
      difficulty: r.difficulty ? String(r.difficulty) : undefined,
      score: Number(r.score),
      accuracy: r.accuracy !== null && r.accuracy !== undefined ? Number(r.accuracy) : undefined,
      maxCombo: r.max_combo !== null && r.max_combo !== undefined ? Number(r.max_combo) : undefined,
      championshipId: r.championship_id ? String(r.championship_id) : undefined,
      validated: Boolean(r.validated),
      source: (r.source as 'online' | 'championship') || 'online',
      createdAt: String(r.created_at),
    }));
  }

  public async insertRanking(entry: Omit<RankingEntry, 'id' | 'createdAt'>): Promise<RankingEntry | null> {
    if (!this.supabase) return null;
    const {data, error} = await this.supabase
      .from('rankings')
      .insert({
        player_id: entry.playerId,
        nickname: entry.nickname,
        category: entry.category,
        mode: entry.mode ?? null,
        difficulty: entry.difficulty ?? null,
        score: entry.score,
        accuracy: entry.accuracy ?? null,
        max_combo: entry.maxCombo ?? null,
        championship_id: entry.championshipId ?? null,
        validated: true,
        source: entry.source,
      })
      .select('*')
      .single();

    if (error || !data) return null;
    return {
      ...entry,
      id: String(data.id),
      createdAt: String(data.created_at),
    };
  }

  public async deleteRanking(id: string): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from('rankings').delete().eq('id', id);
    if (!error) {
      await this.recordAuditLog('DELETE', 'ranking', 'Registro removido do ranking oficial', id);
      return true;
    }
    return false;
  }

  public async listChampionships(): Promise<Championship[]> {
    if (!this.supabase) return [];
    const {data} = await this.supabase.from('championships').select('*').order('starts_at', {ascending: false});
    const now = Date.now();
    return (data || []).map((c) => {
      const start = new Date(String(c.starts_at)).getTime();
      const end = new Date(String(c.ends_at)).getTime();
      const derivedStatus: Championship['status'] =
        now < start ? 'Agendado' : now > end ? 'Encerrado' : (c.status as Championship['status']) || 'Ativo';
      return {
        id: String(c.id),
        name: String(c.name),
        description: String(c.description),
        rules: String(c.rules),
        startsAt: String(c.starts_at),
        endsAt: String(c.ends_at),
        style: c.style as Championship['style'],
        difficulty: c.difficulty as Championship['difficulty'],
        challengeScope: c.challenge_scope as Championship['challengeScope'],
        scoringCriteria: String(c.scoring_criteria),
        prizeDescription: c.prize_authorized && c.prize_description ? String(c.prize_description) : undefined,
        prizeAuthorized: Boolean(c.prize_authorized),
        status: derivedStatus,
        participantsCount: Number(c.participants_count || 0),
      };
    });
  }

  public async upsertChampionship(c: Championship): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from('championships').upsert({
      id: c.id,
      name: c.name,
      description: c.description,
      rules: c.rules,
      starts_at: c.startsAt,
      ends_at: c.endsAt,
      style: c.style,
      difficulty: c.difficulty,
      challenge_scope: c.challengeScope,
      scoring_criteria: c.scoringCriteria,
      prize_description: c.prizeAuthorized ? c.prizeDescription ?? null : null,
      prize_authorized: c.prizeAuthorized,
      status: c.status,
      participants_count: c.participantsCount,
    });
    if (!error) {
      await this.recordAuditLog('UPSERT', 'championship', `Campeonato salvo: ${c.name}`, c.id);
      return true;
    }
    return false;
  }

  public async deleteChampionship(id: string): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from('championships').delete().eq('id', id);
    if (!error) {
      await this.recordAuditLog('DELETE', 'championship', 'Campeonato excluído', id);
      return true;
    }
    return false;
  }

  public async listProducts(): Promise<CatalogProduct[]> {
    if (!this.supabase) return [];
    const {data} = await this.supabase.from('products').select('*').order('created_at', {ascending: false});
    return (data || []).map((p) => ({
      id: String(p.id),
      category: p.category as CatalogProduct['category'],
      brand: String(p.brand),
      model: String(p.model),
      description: String(p.description),
      specs: String(p.specs || ''),
      price: p.price !== null && p.price !== undefined ? Number(p.price) : undefined,
      priceLabel: p.price_label ? String(p.price_label) : undefined,
      condition: p.condition as CatalogProduct['condition'],
      availability: p.availability as CatalogProduct['availability'],
      commercialUrl: p.commercial_url ? String(p.commercial_url) : undefined,
      whatsappNumber: p.whatsapp_number ? String(p.whatsapp_number) : undefined,
      imageUrls: Array.isArray(p.image_urls) ? (p.image_urls as string[]) : [],
      featured: Boolean(p.featured),
      collectionItemId: p.collection_item_id ? String(p.collection_item_id) : undefined,
    }));
  }

  public async upsertProduct(p: CatalogProduct): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from('products').upsert({
      id: p.id,
      category: p.category,
      brand: p.brand,
      model: p.model,
      description: p.description,
      specs: p.specs,
      price: p.price ?? null,
      price_label: p.priceLabel ?? null,
      condition: p.condition,
      availability: p.availability,
      commercial_url: p.commercialUrl ?? null,
      whatsapp_number: p.whatsappNumber ?? null,
      image_urls: p.imageUrls,
      featured: p.featured,
      collection_item_id: p.collectionItemId ?? null,
    });
    if (!error) {
      await this.recordAuditLog('UPSERT', 'product', `Produto salvo: ${p.brand} ${p.model}`, p.id);
      return true;
    }
    return false;
  }

  public async deleteProduct(id: string): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from('products').delete().eq('id', id);
    if (!error) {
      await this.recordAuditLog('DELETE', 'product', 'Produto removido do catálogo', id);
      return true;
    }
    return false;
  }

  public async listJsonTable<T>(table: string, fallback: T[]): Promise<T[]> {
    if (!this.supabase) return fallback;
    const {data} = await this.supabase.from(table).select('payload');
    if (!data || data.length === 0) return fallback;
    return data.map((row) => row.payload as T);
  }

  public async upsertJsonItem<T extends {id: string}>(table: string, item: T): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from(table).upsert({
      id: item.id,
      payload: item,
      updated_at: new Date().toISOString(),
    });
    if (!error) {
      await this.recordAuditLog('UPSERT', table, `Registro salvo em ${table}`, item.id);
      return true;
    }
    return false;
  }

  public async deleteJsonItem(table: string, id: string): Promise<boolean> {
    if (!this.supabase) return false;
    const {error} = await this.supabase.from(table).delete().eq('id', id);
    if (!error) {
      await this.recordAuditLog('DELETE', table, `Registro removido de ${table}`, id);
      return true;
    }
    return false;
  }

  public async getBootstrapContent(): Promise<{
    settings: CompanySettings;
    products: CatalogProduct[];
    collections: CollectionItem[];
    quizQuestions: QuizQuestion[];
    guessQuestions: GuessDrumQuestion[];
    campaigns: Campaign[];
    coupons: Coupon[];
    challenges: ChallengeDef[];
  }> {
    const [settings, products, collections, quizQuestions, guessQuestions, campaigns, coupons, challenges] =
      await Promise.all([
        this.getSettings(),
        this.listProducts(),
        this.listJsonTable<CollectionItem>('collections', INITIAL_COLLECTION_ITEMS),
        this.listJsonTable<QuizQuestion>('quiz_questions', INITIAL_QUIZ_QUESTIONS),
        this.listJsonTable<GuessDrumQuestion>('guess_questions', INITIAL_GUESS_QUESTIONS),
        this.listJsonTable<Campaign>('campaigns', []),
        this.listJsonTable<Coupon>('coupons', []),
        this.listJsonTable<ChallengeDef>('challenges', DAILY_WEEKLY_CHALLENGES),
      ]);

    return {
      settings,
      products,
      collections,
      quizQuestions,
      guessQuestions,
      campaigns,
      coupons,
      challenges,
    };
  }
}

export const dataStore = new DataStore();
